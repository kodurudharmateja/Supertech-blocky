/*
 * sensors.js - talks to the phone's sensors, camera, location and NFC.
 *
 * Play runs an app in a locked frame that cannot reach these, so builder.js uses this
 * file for it and passes the readings in. An exported app gets a copy of this function
 * and uses it directly. So: like runtime.js, do not use anything from outside it,
 * except SupertechBarcodes (vendor/zxing), which is there only when an app needs it.
 *
 * start(kind, options, tell) begins and returns a function that stops it.
 * tell(data) is called with each reading, or with { problem: 'words', missing: true or false }.
 *   motion { x, y, z }          movement and gravity, in m/s²
 *   turn   { x, y, z }          turning speed, in degrees a second
 *   tilt   { pitch, roll, compass }   degrees; compass is null when there is none
 *   magnet { x, y, z }  light { lux }
 *   place  { latitude, longitude, altitude, accuracy, speed }   options: follow
 *   scan   { text, kind } or { closed: true }
 *   nfc    { text } or { written: true }   options: write
 */
function SupertechSensors(mount) {
  function make(tag, css, text) {
    var e = document.createElement(tag); e.style.cssText = css || '';
    if (text) e.textContent = text;
    return e;
  }
  var over = mount === document.body ? 'fixed' : 'absolute';
  var button = 'min-height:46px;border:0;border-radius:10px;padding:8px 14px;font:600 16px system-ui,sans-serif;cursor:pointer;background:#fff;color:#1b1b3a;';

  /*
   * iPhones, and newer versions of Chrome, need permission for motion, and may only ask
   * after a tap. So when nobody has answered yet, show a button that asks.
   */
  var asking = [], banner = null;
  function allow(Type, waiting, yes, no) {
    var ask = function (other) {
      Type.requestPermission().then(function (a) { if (a === 'granted') yes(); else if (a === 'denied') no(); else other(); }, other);
    };
    if (!Type.requestPermission) { yes(); return; }
    ask(function () { setTimeout(function () { // readings may be coming in already
      if (!waiting()) return;
      asking.push(function () { ask(no); });
      if (banner) return;
      banner = make('button', button + 'position:' + over + ';z-index:97;left:14px;right:14px;bottom:18px;background:#4527a0;color:#fff', 'Tap here to turn on motion sensors');
      banner.onclick = function () { hush(); asking.splice(0).forEach(function (f) { f(); }); };
      mount.append(banner);
    }, 500); });
  }
  function hush() { if (banner) banner.remove(); banner = null; }

  /* Listen to window events. read(event) gives a reading, or null when the event is empty. */
  function listen(Type, names, read, tell) {
    var off = false, seen = false, timer = null;
    function none(words, missing) { if (!off && !seen) tell({ problem: words, missing: missing }); }
    function wait() { if (!timer) timer = setTimeout(function () { none('This device has no sensor for this.', true); }, 1500); }
    function hear(e) {
      if (off) return;
      var data = read(e);
      if (data) { seen = true; tell(data); } else wait(); // an empty event means there is no sensor
    }
    if (!Type) timer = setTimeout(function () { none('This browser has no motion sensors.', true); }, 0);
    else {
      names.forEach(function (n) { addEventListener(n, hear); });
      allow(Type, function () { return !off && !seen && !timer; }, wait, function () { none('Motion sensors were not allowed.', false); });
    }
    return function () { off = true; clearTimeout(timer); names.forEach(function (n) { removeEventListener(n, hear); }); };
  }
  var apple = !!window.DeviceOrientationEvent && 'webkitCompassHeading' in DeviceOrientationEvent.prototype;

  /* Chrome's newer sensors, such as Magnetometer. */
  function generic(name, words, read, tell) {
    var s = null, off = false;
    function fail(problem, missing) { setTimeout(function () { if (!off) tell({ problem: problem, missing: missing }); }, 0); }
    if (!window[name]) fail(words, true);
    else try {
      s = new window[name]({ frequency: 10 });
      s.onreading = function () { if (!off) tell(read(s)); };
      s.onerror = function (e) {
        var refused = e.error.name === 'NotAllowedError';
        fail(refused ? 'This sensor was not allowed.' : 'This device has no sensor for this.', !refused);
      };
      s.start();
    } catch (e) { s = null; fail('This sensor was not allowed.', false); }
    return function () { off = true; if (s) s.stop(); };
  }

  var kinds = {
    motion: function (o, tell) {
      return listen(window.DeviceMotionEvent, ['devicemotion'], function (e) {
        var a = e.accelerationIncludingGravity, k = apple ? -1 : 1; // iPhones use the opposite signs
        return a && a.x !== null && a.z !== null ? { x: a.x * k, y: a.y * k, z: a.z * k } : null;
      }, tell);
    },
    turn: function (o, tell) {
      return listen(window.DeviceMotionEvent, ['devicemotion'], function (e) {
        var r = e.rotationRate;
        return r && r.alpha !== null ? { x: r.alpha, y: r.beta, z: r.gamma } : null;
      }, tell);
    },
    tilt: function (o, tell) {
      var north = false; // has a reading that knows where north is come in?
      return listen(window.DeviceOrientationEvent, ['deviceorientationabsolute', 'deviceorientation'], function (e) {
        if (e.beta === null || e.gamma === null) return null;
        var compass = null;
        if (typeof e.webkitCompassHeading === 'number' && e.webkitCompassHeading >= 0) compass = e.webkitCompassHeading;
        else if (e.absolute && e.alpha !== null) compass = (360 - e.alpha + (Math.abs(e.beta) > 90 ? 180 : 0)) % 360;
        if (compass !== null) north = true; else if (north) return null;
        return { pitch: -e.beta, roll: -e.gamma, compass: compass };
      }, tell);
    },
    magnet: function (o, tell) {
      return generic('Magnetometer', 'This browser does not share its magnetic field sensor.', function (s) { return { x: s.x, y: s.y, z: s.z }; }, tell);
    },
    light: function (o, tell) {
      return generic('AmbientLightSensor', 'This browser does not share its light sensor.', function (s) { return { lux: s.illuminance }; }, tell);
    },
    place: function (o, tell) {
      var off = false, id = null, set = { timeout: o.follow ? 60000 : 15000, enableHighAccuracy: !!o.follow };
      function good(p) {
        var c = p.coords;
        if (!off) tell({ latitude: c.latitude, longitude: c.longitude, altitude: c.altitude, accuracy: c.accuracy, speed: c.speed });
      }
      function bad(e) { if (!off) tell({ problem: e && e.code === 1 ? 'Location was not allowed.' : 'The place could not be found.', missing: false }); }
      if (!navigator.geolocation) setTimeout(bad, 0);
      else if (o.follow) id = navigator.geolocation.watchPosition(good, bad, set);
      else navigator.geolocation.getCurrentPosition(good, bad, set);
      return function () { off = true; if (id !== null) navigator.geolocation.clearWatch(id); };
    },
    scan: scan,
    nfc: function (o, tell) {
      var off = false, stop = new AbortController();
      function fail(e) {
        if (off) return;
        var name = e && e.name;
        tell({ problem: !name ? 'This browser cannot use NFC tags. Chrome on Android can.' : name === 'NotAllowedError' ? 'NFC was not allowed. Start it from a button tap.' :
          name === 'NotSupportedError' || name === 'NotReadableError' ? 'NFC is missing or turned off on this device.' : 'The tag could not be used. Try again.', missing: !name });
      }
      if (!window.NDEFReader) setTimeout(fail, 0);
      else {
        var reader = new NDEFReader();
        if (typeof o.write === 'string') reader.write(o.write, { signal: stop.signal }).then(function () { if (!off) tell({ written: true }); }, fail);
        else {
          reader.onreading = function (e) {
            var words = [];
            e.message.records.forEach(function (r) {
              if (r.data && /^(text|url|absolute-url)$/.test(r.recordType)) words.push(new TextDecoder(r.encoding || 'utf-8').decode(r.data));
            });
            if (!off) tell({ text: words.join('\n') });
          };
          reader.onreadingerror = function () { fail({ name: 'ReadError' }); };
          reader.scan({ signal: stop.signal }).catch(fail);
        }
      }
      return function () { off = true; stop.abort(); };
    }
  };

  /* ---- barcodes ---- */
  function scan(o, tell) {
    var off = false, stream = null, timer = null, native = null, lib = null, reader = null;
    var box = make('div', 'position:' + over + ';inset:0;border-radius:inherit;z-index:98;background:#1b1b3a;color:#fff;display:flex;flex-direction:column;gap:10px;padding:14px;box-sizing:border-box;font:16px/1.4 system-ui,sans-serif');
    var video = make('video', 'flex:1;min-height:0;width:100%;object-fit:cover;border-radius:10px;background:#000');
    var words = make('div', 'text-align:center', 'Point the camera at a code'), row = make('div', 'display:flex;gap:10px');
    var pick = make('label', button + 'flex:1;display:grid;place-items:center;box-sizing:border-box;text-align:center', 'Use a picture'), file = make('input', 'position:absolute;opacity:0;width:1px;height:1px');
    var close = make('button', button + 'flex:1', 'Cancel');
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Scan a code'); words.setAttribute('role', 'status');
    video.muted = true; video.playsInline = true; video.setAttribute('playsinline', '');
    file.type = 'file'; file.accept = 'image/*'; close.type = 'button';
    pick.append(file); row.append(pick, close); box.append(video, words, row); mount.append(box); close.focus();

    function stop() {
      off = true; clearTimeout(timer); box.remove();
      if (stream) stream.getTracks().forEach(function (t) { t.stop(); });
    }
    var refused = false; // the person said no to the camera
    function done(data) { if (off) return; stop(); tell(data); }
    close.onclick = function () { done({ closed: true, refused: refused }); };
    box.onkeydown = function (e) { if (e.key === 'Escape') done({ closed: true, refused: refused }); };

    /* Look for a code in a video or picture. Gives { text, kind } or null. */
    function look(source, w, h, most) {
      var k = Math.min(1, most / Math.max(w, h)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
      var g = c.getContext('2d', { willReadFrequently: true });
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); // a clear background counts as white
      g.drawImage(source, 0, 0, c.width, c.height);
      if (native) return native.detect(c).then(function (list) {
        return list[0] ? { text: list[0].rawValue, kind: list[0].format } : null;
      }, function () { native = null; return null; });
      if (!lib) {
        if (typeof SupertechBarcodes !== 'function') return Promise.reject(new Error('no reader'));
        lib = SupertechBarcodes(); reader = new lib.MultiFormatReader();
        reader.setHints(new Map([[lib.DecodeHintType.TRY_HARDER, true]]));
      }
      try {
        var r = reader.decodeWithState(new lib.BinaryBitmap(new lib.HybridBinarizer(new lib.HTMLCanvasElementLuminanceSource(c))));
        return Promise.resolve({ text: r.getText(), kind: lib.BarcodeFormat[r.getBarcodeFormat()].toLowerCase() });
      } catch (e) { return Promise.resolve(null); } // no code in this picture
    }
    function again() {
      if (off) return;
      if (video.readyState < 2) { timer = setTimeout(again, 200); return; }
      look(video, video.videoWidth, video.videoHeight, 1000).then(function (found) {
        if (found) done(found); else if (!off) timer = setTimeout(again, 150);
      }, function () { words.textContent = 'The code reader could not be loaded.'; });
    }
    file.onchange = function () {
      if (!file.files[0]) return;
      var url = URL.createObjectURL(file.files[0]), img = new Image();
      var sorry = function () { URL.revokeObjectURL(url); file.value = ''; words.textContent = 'No code found in that picture. Try another.'; };
      img.onerror = sorry;
      img.onload = function () {
        look(img, img.width, img.height, 1600).then(function (found) {
          if (!found) { sorry(); return; }
          URL.revokeObjectURL(url); done(found);
        }, sorry);
      };
      img.src = url;
    };

    var formats = window.BarcodeDetector ? BarcodeDetector.getSupportedFormats().catch(function () { return []; }) : Promise.resolve([]);
    formats.then(function (list) {
      if (list.indexOf('qr_code') >= 0) native = new BarcodeDetector();
      if (!navigator.mediaDevices) throw new Error('no camera');
      return navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } } });
    }).then(function (s) {
      stream = s;
      if (off) { stop(); return; }
      video.srcObject = s; video.play().catch(function () { /* it plays after a tap */ }); again();
    }).catch(function (e) { refused = !!e && e.name === 'NotAllowedError'; if (!off) words.textContent = 'The camera could not be opened. You can use a picture of the code.'; });
    return stop;
  }

  return { start: function (kind, options, tell) { return kinds[kind](options || {}, tell); }, hush: function () { asking = []; hush(); }, kinds: Object.keys(kinds) };
}
