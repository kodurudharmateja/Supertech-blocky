/*
 * media.js - records video and sound, and turns speech into text.
 *
 * It works like links.js: Play runs an app in a locked frame that cannot reach the camera
 * or microphone, so builder.js uses this file for it. An exported app that needs it gets a
 * copy of this function. So: do not use anything from outside it.
 *
 * start(kind, options, tell) begins and returns { send: function (message), stop: function }.
 * send({ finish: true }) ends a recording or stops listening, and keeps what there is.
 * stop() throws it away. tell(data) is called with { problem: 'words', missing } or:
 *   video   { data, seconds } or { closed: true }     options: most, front, sound
 *   sound   { started: true }, then { data, seconds } options: most
 *   speech  { started: true }, { text, final }, { done: true }   options: language, partial
 * `data` is a data: link, so it can go straight into a Video or Music part.
 */
function SupertechMedia(mount) {
  function make(tag, css, text) {
    var e = document.createElement(tag); e.style.cssText = css || '';
    if (text) e.textContent = text;
    return e;
  }
  function soon(tell, data) { setTimeout(function () { tell(data); }, 0); }
  function off(stream) { if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); }
  function read(blob, done) { // the codecs are left out, because not every player understands them
    var r = new FileReader(); r.onload = function () { done(r.result); };
    r.readAsDataURL(new Blob([blob], { type: blob.type.split(';')[0] }));
  }
  function refused(e, what) {
    return e && e.name === 'NotAllowedError' ? 'The ' + what + ' was not allowed.' : e && e.name === 'NotFoundError' ? 'This device has no ' + what + '.' : 'The ' + what + ' could not be opened. Exported apps need an https address.';
  }
  function get(want) {
    return navigator.mediaDevices ? navigator.mediaDevices.getUserMedia(want) : Promise.reject(new Error('none'));
  }
  /* MP4 first, because every browser can play it. */
  function recorder(stream, types, bits, done) {
    var type = types.find(function (t) { return MediaRecorder.isTypeSupported(t); }), bytes = [], began = Date.now();
    var r = new MediaRecorder(stream, Object.assign(type ? { mimeType: type } : {}, bits));
    r.ondataavailable = function (e) { if (e.data.size) bytes.push(e.data); };
    r.onstop = function () { done(new Blob(bytes, { type: r.mimeType || type }), Math.round((Date.now() - began) / 100) / 10); };
    r.start(1000);
    return r;
  }

  function sound(o, tell) {
    var over = false, stream = null, rec = null, timer = null;
    function finish() { clearTimeout(timer); if (rec && rec.state !== 'inactive') rec.stop(); else if (!rec) { over = true; tell({ closed: true }); } }
    if (!window.MediaRecorder) { soon(tell, { problem: 'This browser cannot record sound.' }); return { send: function () {}, stop: function () {} }; }
    get({ audio: true }).then(function (s) {
      stream = s; if (over) { off(s); return; }
      rec = recorder(s, ['audio/mp4;codecs=mp4a.40.2', 'audio/webm;codecs=opus', 'audio/mp4', 'audio/webm'], { audioBitsPerSecond: 64000 }, function (blob, seconds) {
        off(s); if (over) return;
        read(blob, function (data) { if (!over) tell({ data: data, seconds: seconds }); });
      });
      tell({ started: true });
      if (Number(o.most) > 0) timer = setTimeout(finish, o.most * 1000);
    }).catch(function (e) { off(stream); if (!over) tell({ problem: refused(e, 'microphone') }); });
    return { send: function (m) { if (m && m.finish && !over) finish(); }, stop: function () { over = true; clearTimeout(timer); if (rec && rec.state !== 'inactive') rec.stop(); off(stream); } };
  }

  function video(o, tell) {
    var over = false, stream = null, rec = null, timer = null, most = Number(o.most) > 0 ? Number(o.most) : 0;
    var button = 'flex:1;min-height:46px;border:0;border-radius:10px;padding:8px 14px;font:600 16px system-ui,sans-serif;cursor:pointer;background:#fff;color:#1b1b3a;';
    var box = make('div', 'position:' + (mount === document.body ? 'fixed' : 'absolute') + ';inset:0;border-radius:inherit;z-index:98;background:#1b1b3a;color:#fff;display:flex;flex-direction:column;gap:10px;padding:14px;box-sizing:border-box;font:16px/1.4 system-ui,sans-serif');
    var view = make('video', 'flex:1;min-height:0;width:100%;object-fit:contain;border-radius:10px;background:#000' + (o.front ? ';transform:scaleX(-1)' : ''));
    var words = make('div', 'text-align:center', 'Opening the camera…'), row = make('div', 'display:flex;flex-wrap:wrap;gap:10px');
    var go = make('button', button + 'background:#c2185b;color:#fff;flex-basis:100%', 'Start recording');
    var pick = make('label', button + 'display:grid;place-items:center;box-sizing:border-box;text-align:center', 'Use a file'), file = make('input', 'position:absolute;opacity:0;width:1px;height:1px');
    var close = make('button', button, 'Cancel');
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Record a video'); words.setAttribute('role', 'status');
    view.muted = true; view.playsInline = true; view.setAttribute('playsinline', '');
    file.type = 'file'; file.accept = 'video/*'; go.type = close.type = 'button'; go.disabled = true; go.style.opacity = '.5';
    pick.append(file); row.append(go, pick, close); box.append(view, words, row); mount.append(box); close.focus();

    function stop() { over = true; clearInterval(timer); box.remove(); if (rec && rec.state !== 'inactive') rec.stop(); off(stream); }
    function done(data) { if (!over) { stop(); tell(data); } }
    function finish() { clearInterval(timer); if (rec && rec.state !== 'inactive') { rec.stop(); words.textContent = 'Saving…'; go.disabled = true; } }
    var denied = false; // the person said no to the camera
    close.onclick = function () { done({ closed: true, refused: denied }); };
    box.onkeydown = function (e) { if (e.key === 'Escape') done({ closed: true, refused: denied }); };
    file.onchange = function () {
      var f = file.files[0]; if (!f) return;
      if (!/^video\//.test(f.type) || f.size > 50e6) { words.textContent = 'Choose a video smaller than 50 MB.'; file.value = ''; return; }
      var probe = make('video'), url = URL.createObjectURL(f);
      var use = function () { var s = isFinite(probe.duration) ? Math.round(probe.duration * 10) / 10 : 0; URL.revokeObjectURL(url); read(f, function (data) { done({ data: data, seconds: s }); }); };
      probe.preload = 'metadata'; probe.onloadedmetadata = use; probe.onerror = use; probe.src = url;
    };
    go.onclick = function () {
      if (rec) { finish(); return; }
      try {
        rec = recorder(stream, ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'], { videoBitsPerSecond: 1500000, audioBitsPerSecond: 64000 }, function (blob, seconds) {
          if (!over) read(blob, function (data) { done({ data: data, seconds: seconds }); });
        });
      } catch (e) { words.textContent = 'This browser cannot record video. You can use a file.'; go.disabled = true; return; }
      var began = Date.now(), show = function () {
        var s = Math.floor((Date.now() - began) / 1000); words.textContent = 'Recording: ' + s + (most ? ' of ' + most : '') + ' seconds';
        if (most && s >= most) finish();
      };
      go.textContent = 'Stop recording'; pick.style.display = 'none'; show(); timer = setInterval(show, 250);
    };
    var look = { facingMode: o.front ? 'user' : 'environment', width: { ideal: 640 }, height: { ideal: 480 } };
    get({ video: look, audio: !!o.sound }).catch(function (e) { if (!o.sound || (e && e.name === 'NotAllowedError')) throw e; return get({ video: look }); }).then(function (s) { // a camera with no microphone still works
      stream = s; if (over) { off(s); return; }
      if (!window.MediaRecorder) { off(s); words.textContent = 'This browser cannot record video. You can use a file.'; return; }
      view.srcObject = s; view.play().catch(function () { /* it plays after a tap */ });
      words.textContent = 'Ready'; go.disabled = false; go.style.opacity = ''; go.focus();
    }).catch(function (e) { denied = !!e && e.name === 'NotAllowedError'; if (!over) words.textContent = refused(e, 'camera') + ' You can use a file.'; });
    return { send: function (m) { if (m && m.finish) finish(); }, stop: stop };
  }

  function speech(o, tell) {
    var Type = window.SpeechRecognition || window.webkitSpeechRecognition, over = false, r = null, said = '', sent = false;
    var nothing = { send: function () {}, stop: function () {} };
    if (!Type) { soon(tell, { problem: 'This browser cannot turn speech into text. Chrome and Safari can.', missing: true }); return nothing; }
    try {
      r = new Type(); r.lang = String(o.language || ''); r.interimResults = !!o.partial; r.continuous = false;
      r.onstart = function () { if (!over) tell({ started: true }); };
      r.onresult = function (e) {
        said = [].map.call(e.results, function (x) { return x[0].transcript; }).join('').trim();
        var final = e.results.length > 0 && [].every.call(e.results, function (x) { return x.isFinal; });
        if (over || sent) return;
        if (final) sent = true;
        tell({ text: said, final: final });
      };
      r.onerror = function (e) {
        if (over || sent || e.error === 'aborted') return;
        sent = true;
        var why = { 'no-speech': 'Nothing was heard.', 'audio-capture': 'This device has no microphone.', 'not-allowed': 'The microphone was not allowed.', 'language-not-supported': 'This browser does not know that language.' }[e.error];
        tell({ problem: why || 'The speech service did not answer.', missing: !why || e.error === 'audio-capture' });
      };
      r.onend = function () { // some browsers never say that the words are final
        if (over) return;
        if (!sent && said) tell({ text: said, final: true });
        tell({ done: true });
      };
      r.start();
    } catch (e) { soon(tell, { problem: 'The speech service did not start.', missing: true }); return nothing; }
    return { send: function (m) { if (m && m.finish && !over) r.stop(); }, stop: function () { over = true; r.abort(); } };
  }

  var kinds = { video: video, sound: sound, speech: speech };
  return { kinds: Object.keys(kinds), start: function (kind, options, tell) { return kinds[kind](options || {}, tell); } };
}
