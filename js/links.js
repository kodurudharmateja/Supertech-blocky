/*
 * links.js - talks to Bluetooth devices, boards on a USB cable, and other apps.
 *
 * It works like sensors.js. Play runs an app in a locked frame, so builder.js uses this file
 * for it and passes messages both ways. An exported app gets a copy of this function. So:
 * do not use anything from outside it.
 *
 * start(kind, options, tell) begins and returns { send: function (message), stop: function }.
 * tell(data) is called with { problem: 'words', missing, cancelled } when something goes wrong, or:
 *   wire  { open: true }, { bytes: [numbers] }, { closed: true }
 *         options: bluetooth, uuid, speed      send({ bytes: [numbers] })
 *   ble   { open: true, name, services }, { value, service, characteristic }, { written: true, … }, { closed: true }
 *         options: name, services, timeout, again
 *         send({ act: 'read' | 'write' | 'listen' | 'unlisten', service, characteristic, format, value })
 *   open  { opened: true }                     options: url, android
 */
function SupertechLinks(mount) {
  var inside = mount !== document.body; // true in the builder, where the app is somebody's test run

  /* ---- a small question at the bottom of the screen ---- */
  // Browsers only show their device list, or open another app, just after a tap.
  var sheets = [];
  function make(tag, css, text) {
    var e = document.createElement(tag); e.style.cssText = css;
    if (text) e.textContent = text;
    return e;
  }
  function ask(words, yesWords, yes, no) {
    var button = 'flex:1;min-height:46px;border:0;border-radius:10px;padding:8px 14px;font:600 16px system-ui,sans-serif;cursor:pointer;';
    var box = make('div', 'position:' + (inside ? 'absolute' : 'fixed') + ';z-index:96;left:14px;right:14px;bottom:18px;padding:14px;border-radius:10px;background:#1b1b3a;color:#fff;font:16px/1.4 system-ui,sans-serif;box-sizing:border-box');
    var row = make('div', 'display:flex;gap:10px;margin-top:10px');
    var go = make('button', button + 'background:#ffc531;color:#1b1b3a', yesWords), leave = make('button', button + 'background:#fff;color:#1b1b3a', 'Cancel');
    go.type = leave.type = 'button'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', yesWords);
    row.append(go, leave); box.append(make('div', 'overflow-wrap:anywhere;max-height:120px;overflow:auto', words), row);
    function close() {
      var i = sheets.indexOf(box); if (i < 0) return;
      sheets.splice(i, 1); box.remove(); if (sheets[0]) mount.append(sheets[0]);
    }
    go.onclick = function () { close(); yes(); };
    leave.onclick = function () { close(); no(); };
    sheets.push(box); if (sheets.length === 1) mount.append(box); // one at a time
    return close;
  }
  function tapped() { return !navigator.userActivation || navigator.userActivation.isActive; }
  /* Run fn now if a tap just happened. If not, show a button for it. */
  function afterTap(words, yesWords, fn, tell) {
    if (tapped()) { fn(); return function () {}; }
    return ask(words, yesWords, fn, function () { tell({ problem: 'No device was chosen.', cancelled: true }); });
  }
  function soon(tell, data) { setTimeout(function () { tell(data); }, 0); }
  function chosen(e) { // why did the device list close?
    if (e.name === 'NotFoundError' || e.name === 'AbortError') return { problem: 'No device was chosen.', cancelled: true };
    if (e.name === 'SecurityError' || e.name === 'NotAllowedError') return { problem: 'The browser did not allow this. Exported apps need an https address.', cancelled: true };
    return { problem: e.message || 'It did not work.', cancelled: true };
  }

  /* ---- classic Bluetooth and USB cable: a stream of bytes each way ---- */
  function wire(o, tell) {
    var off = false, port = null, reader = null, writer = null, line = Promise.resolve(), cover = function () {}, over = false;
    if (!navigator.serial) {
      soon(tell, { problem: 'This browser cannot do this. Use Chrome or Edge on a computer, or a recent Chrome on Android, at an https address.', missing: true });
      return { send: function () {}, stop: function () { off = true; } };
    }
    function shut() {
      if (over || !port) return; over = true;
      var p = port, w = writer; port = writer = null;
      (reader ? reader.cancel().catch(function () {}) : Promise.resolve()).then(function () {
        try { if (w) w.releaseLock(); } catch (e) { /* already gone */ }
        return p.close();
      }).catch(function () { /* unplugged */ });
    }
    function lost() { if (!off && !over) { shut(); tell({ closed: true }); } }
    function read(p) {
      if (off || !p.readable) { lost(); return; }
      reader = p.readable.getReader();
      (function next() {
        reader.read().then(function (r) {
          if (r.done) { reader.releaseLock(); reader = null; lost(); return; }
          if (!off) tell({ bytes: Array.from(r.value) });
          next();
        }, function () { // a small fault leaves a new stream to read; an unplugged cable does not
          reader.releaseLock(); reader = null; read(p);
        });
      })();
    }
    cover = afterTap('This app wants to connect to a device.', 'Choose a device', function () {
      var want = {};
      if (o.bluetooth) {
        var id = String(o.uuid || '').trim().toLowerCase() || '00001101-0000-1000-8000-00805f9b34fb';
        want = { filters: [{ bluetoothServiceClassId: id }], allowedBluetoothServiceClassIds: [id] };
      }
      var got = false;
      new Promise(function (yes) { yes(navigator.serial.requestPort(want)); }).then(function (p) {
        got = true;
        if (off) return;
        return p.open({ baudRate: Math.max(1, Math.round(Number(o.speed)) || 9600), bufferSize: 4096 }).then(function () {
          port = p;
          if (off) { shut(); return; }
          writer = p.writable.getWriter();
          tell({ open: true }); read(p);
        });
      }).catch(function (e) {
        if (off) return;
        if (got) tell({ problem: o.bluetooth ? 'The device did not answer. Check that it is on, near and paired.' : 'The port could not be opened. Close other programs that use it, such as the Arduino Serial Monitor.' });
        else if (o.bluetooth && e.name === 'TypeError') tell({ problem: 'This browser cannot use Bluetooth like this, or the service id is wrong. Chrome and Edge can.', missing: true });
        else tell(chosen(e));
      });
    }, tell);
    return {
      send: function (m) {
        if (!m || !Array.isArray(m.bytes)) return;
        line = line.then(function () { if (writer) return writer.write(new Uint8Array(m.bytes)); }).catch(lost);
      },
      stop: function () { off = true; cover(); line.then(shut); } // let the last words out first
    };
  }

  /* ---- Bluetooth low energy ---- */
  // A web page may only use services it names before connecting, so common ones are always named.
  var common = ['battery_service', 'device_information', 'heart_rate', 'environmental_sensing', 'cycling_speed_and_cadence', 'health_thermometer', 'generic_access',
    '6e400001-b5a3-f393-e0a9-e50e24dcca9e', // text service on micro:bit and many ESP32 boards
    0xffe0, 0xffe5, 0xfff0, // HM-10 modules and many small lamps
    '19b10000-e8f2-537e-4f6c-d104768a1214', // Arduino's own examples
    '4fafc201-1fb5-459e-8fcc-c5c9c331914b', // ESP32's own examples
    'e95d0753-251d-470a-a062-fa1922dfa9a8', 'e95d9882-251d-470a-a062-fa1922dfa9a8', 'e95dd91d-251d-470a-a062-fa1922dfa9a8', // micro:bit movement, buttons, lights
    'e95d6100-251d-470a-a062-fa1922dfa9a8', 'e95df2d8-251d-470a-a062-fa1922dfa9a8', 'e95d127b-251d-470a-a062-fa1922dfa9a8']; // micro:bit temperature, compass, pins
  function uuid(v) { // "180F", "0x180f", a full id, or a name such as battery_service
    v = String(v).trim().toLowerCase();
    return /^(0x)?[0-9a-f]{4}$/.test(v) ? parseInt(v.replace('0x', ''), 16) : v;
  }
  var formats = { // name: [bytes for each number, reader, writer]
    u8: [1, 'getUint8', 'setUint8'], i8: [1, 'getInt8', 'setInt8'], u16: [2, 'getUint16', 'setUint16'], i16: [2, 'getInt16', 'setInt16'],
    u32: [4, 'getUint32', 'setUint32'], i32: [4, 'getInt32', 'setInt32'], f32: [4, 'getFloat32', 'setFloat32']
  };
  function decode(view, format) {
    var f = formats[format], out = [];
    if (!f) return new TextDecoder().decode(view).replace(/\0+$/, '');
    for (var i = 0; i + f[0] <= view.byteLength; i += f[0]) out.push(view[f[1]](i, true));
    return out.length === 1 ? out[0] : out;
  }
  function encode(value, format) {
    var f = formats[format];
    if (!f) return new TextEncoder().encode(Array.isArray(value) ? value.join('') : String(value));
    var list = Array.isArray(value) ? value : String(value).split(/[\s,]+/).filter(Boolean);
    var view = new DataView(new ArrayBuffer(list.length * f[0]));
    list.forEach(function (n, i) { view[f[2]](i * f[0], Number(n) || 0, true); });
    return view;
  }
  function ble(o, tell) {
    var off = false, device = null, up = false, line = Promise.resolve(), heard = {}, tries = 0, timer = null, cover = function () {};
    if (!navigator.bluetooth) {
      soon(tell, { problem: 'This browser cannot use Bluetooth. Use Chrome or Edge on Android or a computer, at an https address.', missing: true });
      return { send: function () {}, stop: function () { off = true; } };
    }
    function within(promise) { // give up when a device never answers
      var t;
      return Promise.race([promise, new Promise(function (yes, no) {
        t = setTimeout(function () { no(new Error('late')); }, Math.max(1, Number(o.timeout) || 10) * 1000);
      })]).finally(function () { clearTimeout(t); });
    }
    function explore(server) {
      return server.getPrimaryServices().catch(function (e) { // a device with none of the named services
        if (e.name === 'NotFoundError') return [];
        throw e;
      }).then(function (list) {
        return list.reduce(function (before, s) { // one at a time, as Bluetooth likes it
          return before.then(function (out) {
            return s.getCharacteristics().catch(function () { return []; }).then(function (cs) {
              out.push({ id: s.uuid, characteristics: cs.map(function (c) {
                var p = c.properties;
                return { id: c.uuid, read: p.read, write: p.write || p.writeWithoutResponse, listen: p.notify || p.indicate };
              }) });
              return out;
            });
          });
        }, Promise.resolve([]));
      });
    }
    function join() {
      return within(device.gatt.connect().then(explore)).then(function (services) {
        if (off) { device.gatt.disconnect(); return; }
        if (!device.gatt.connected) throw new Error('lost');
        up = true; tries = 0;
        tell({ open: true, name: device.name || '', services: services });
        Object.keys(heard).forEach(function (k) { act(heard[k].ask); }); // after coming back
      }).catch(function (e) { device.gatt.disconnect(); throw e; });
    }
    function retry() {
      if (off || ++tries > 10) return;
      timer = setTimeout(function () { join().catch(retry); }, Math.min(10, tries) * 1000);
    }
    function dropped() {
      if (!up) return;
      up = false; if (off) return;
      Object.keys(heard).forEach(function (k) { if (heard[k].quiet) heard[k].quiet(); });
      tell({ closed: true });
      if (o.again) retry();
    }
    function find(m) {
      return device.gatt.getPrimaryService(uuid(m.service)).then(function (s) { return s.getCharacteristic(uuid(m.characteristic)); });
    }
    function act(m) {
      var key = uuid(m.service) + '/' + uuid(m.characteristic);
      function got(view) { if (!off) tell({ value: decode(view, m.format), service: m.service, characteristic: m.characteristic }); }
      if (m.act === 'unlisten') { if (heard[key] && heard[key].quiet) heard[key].quiet(true); delete heard[key]; return; }
      line = line.then(function () { return within(find(m).then(function (c) {
        if (m.act === 'read') return c.readValue().then(got);
        if (m.act === 'write') {
          var data = encode(m.value, m.format);
          return (c.properties.write ? c.writeValueWithResponse(data) : c.writeValueWithoutResponse(data)).then(function () {
            if (!off) tell({ written: true, service: m.service, characteristic: m.characteristic });
          });
        }
        if (heard[key] && heard[key].quiet) heard[key].quiet();
        var hear = function (e) { got(e.target.value); };
        c.addEventListener('characteristicvaluechanged', hear);
        heard[key] = { ask: m, quiet: function (tellDevice) {
          c.removeEventListener('characteristicvaluechanged', hear);
          if (tellDevice && up) c.stopNotifications().catch(function () {});
        } };
        return c.startNotifications();
      })); }).catch(function (e) {
        if (off || !up) return;
        tell({ problem: e.message === 'late' ? 'The device did not answer in time.' : e.name === 'SecurityError' ? 'Add the service ' + m.service + ' to “Services to use” in the settings of this part.' :
          e.name === 'NotFoundError' ? 'The device does not have that service or characteristic.' : e.name === 'NotSupportedError' ? 'The device does not allow that for this characteristic.' :
          e.name === 'TypeError' ? 'That is not a service or characteristic id.' : 'The device could not do that. Try again.', still: true });
      });
    }
    cover = afterTap('This app wants to connect to a Bluetooth device.', 'Choose a device', function () {
      var own = String(o.services || '').split(/[\s,]+/).filter(Boolean).map(uuid), name = String(o.name || '').trim();
      var want = { optionalServices: common.concat(own) };
      if (name) want.filters = [{ namePrefix: name }]; else want.acceptAllDevices = true;
      var got = false;
      new Promise(function (yes) { yes(navigator.bluetooth.requestDevice(want)); }).then(function (d) {
        got = true; if (off) return;
        device = d; d.addEventListener('gattserverdisconnected', dropped);
        return join();
      }).catch(function (e) {
        if (off) return;
        if (got) tell({ problem: 'The device did not answer. Check that it is on and near.' });
        else if (e.name === 'TypeError') tell({ problem: 'One of the “Services to use” is not a service id.' });
        else if (e.name === 'NotFoundError' && /adapter|available/i.test(e.message)) tell({ problem: 'Bluetooth is missing or turned off on this device.', missing: true });
        else tell(chosen(e));
      });
    }, tell);
    return {
      send: function (m) { if (up && m && /^(read|write|listen|unlisten)$/.test(m.act)) act(m); },
      stop: function () {
        off = true; cover(); clearTimeout(timer);
        line.then(function () { if (device) { device.removeEventListener('gattserverdisconnected', dropped); device.gatt.disconnect(); } });
      }
    };
  }

  /* ---- other apps and links ---- */
  function open(o, tell) {
    var url = null, cover = function () {}, off = false;
    try { url = new URL(String(o.url)); } catch (e) { /* not a link */ }
    function done() { if (!off) tell({ opened: true }); }
    function no(words) { soon(function (d) { if (!off) tell(d); }, { problem: words }); }
    // These would run code or open private files, so they are never opened.
    if (!url || /^(javascript|data|blob|file|filesystem|about|vbscript|view-source|chrome|edge|content):$/.test(url.protocol)) no('That link cannot be opened. Start it with https:// or something like tel: or mailto:');
    else if (o.android && !/android/i.test(navigator.userAgent)) no('Only Android phones can open an app this way.');
    else {
      var web = /^https?:$/.test(url.protocol);
      var go = function () {
        // In the builder a new tab keeps the project safe. In an exported app, a phone or mail link needs no tab.
        if (inside) { var a = make('a', ''); a.href = url.href; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.click(); done(); return; }
        if (!web) { location.href = url.href; done(); return; }
        var tab = window.open(url.href, '_blank');
        if (tab) { tab.opener = null; done(); } else confirmFirst();
      };
      var confirmFirst = function () { cover = ask('This app wants to open ' + url.href.slice(0, 300), 'Open', go, function () { tell({ problem: 'It was not opened.' }); }); };
      if (inside || !tapped()) confirmFirst(); else go();
    }
    return { send: function () {}, stop: function () { off = true; cover(); } };
  }

  var kinds = { wire: wire, ble: ble, open: open };
  return { kinds: Object.keys(kinds), start: function (kind, options, tell) { return kinds[kind](options || {}, tell); } };
}
