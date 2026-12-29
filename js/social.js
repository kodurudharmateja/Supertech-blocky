/*
 * social.js - picks people from the phone's contacts, shares things and copies words.
 *
 * It works like links.js: Play runs an app in a locked frame, so builder.js uses this file
 * for it. An exported app that needs it gets a copy of this function. So: do not use
 * anything from outside it.
 *
 * start(kind, options, tell) begins and returns { send, stop }. tell(data) is called once with:
 *   contact  { name, phones, emails, picture } or { closed: true }   options: need ('tel' or 'email'), one
 *   share    { shared: true } or { closed: true }                    options: text, file (a data: link), name
 *   copy     { copied: true }                                        options: text
 * or with { problem: 'words' }.
 */
function SupertechSocial(mount) {
  var inside = mount !== document.body;
  function make(tag, css, text) {
    var e = document.createElement(tag); e.style.cssText = css || '';
    if (text) e.textContent = text;
    return e;
  }
  var button = 'flex:1 1 40%;min-height:46px;border:0;border-radius:10px;padding:8px 14px;font:600 16px system-ui,sans-serif;cursor:pointer;background:#fff;color:#1b1b3a;';
  function tapped() { return !navigator.userActivation || navigator.userActivation.isActive; }

  /* A card at the bottom of the screen. The buttons are [words, function] pairs, and each one closes it. */
  function card(title, words, fields, buttons, closed) {
    var box = make('form', 'position:' + (inside ? 'absolute' : 'fixed') + ';z-index:97;left:14px;right:14px;bottom:18px;max-height:calc(100% - 36px);overflow:auto;padding:14px;border-radius:10px;background:#1b1b3a;color:#fff;font:16px/1.4 system-ui,sans-serif;box-sizing:border-box;display:grid;gap:10px');
    var row = make('div', 'display:flex;flex-wrap:wrap;gap:10px'), inputs = {}, say = make('div', 'overflow-wrap:anywhere;max-height:120px;overflow:auto', words);
    box.noValidate = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', title); say.setAttribute('role', 'status');
    box.append(make('strong', 'font-size:18px', title), say);
    fields.forEach(function (f) { // [name, label, type, what the browser may fill in]
      var l = make('label', 'display:grid;gap:4px;font-weight:600', f[1]), i = inputs[f[0]] = make('input', 'width:100%;box-sizing:border-box;min-height:46px;border:0;border-radius:10px;padding:8px 12px;font:16px system-ui,sans-serif;background:#fff;color:#1b1b3a');
      i.type = f[2]; i.name = f[0]; i.autocomplete = f[3]; l.append(i); box.append(l);
    });
    function close() { box.remove(); }
    buttons.concat([['Cancel', closed]]).forEach(function (b, n) {
      var e = make('button', button + (n ? '' : 'background:#ffc531;'), b[0]);
      e.type = n || !fields.length ? 'button' : 'submit';
      if (e.type === 'button') e.onclick = function () { close(); b[1](inputs); };
      row.append(e);
    });
    box.onsubmit = function (e) { e.preventDefault(); if (buttons[0][1](inputs, say) !== false) close(); };
    box.onkeydown = function (e) { if (e.key === 'Escape') { close(); closed(); } };
    box.append(row); mount.append(box);
    (fields.length ? inputs[fields[0][0]] : row.firstChild).focus();
    return close;
  }

  /* ---- contacts ---- */
  function contact(o, tell) {
    var off = false, cover = function () {};
    function done(d) { if (!off) { off = true; cover(); tell(d); } }
    function closed() { done({ closed: true }); }
    function picked(p) { // some people have many numbers, so ask which one
      if (!o.one || p.phones.length < 2) { done(p); return; }
      cover = card('Which number?', p.name, [], p.phones.slice(0, 6).map(function (n) {
        return [n, function () { done(Object.assign(p, { phones: [n].concat(p.phones.filter(function (x) { return x !== n; })) })); }];
      }), closed);
    }
    function type() { // most browsers cannot open the contacts
      var need = o.need === 'email' ? 'email' : o.need === 'tel' ? 'phone' : 'name';
      cover = card('Choose a person', 'This browser cannot open your contacts, so type the details here.', [['name', 'Name', 'text', 'name'], ['phone', 'Phone number', 'tel', 'tel'], ['email', 'Email', 'email', 'email']], [['Use this person', function (i, say) {
        var v = function (k) { return i[k].value.trim(); };
        if (!v(need)) { say.textContent = 'Type the ' + { email: 'email', phone: 'phone number', name: 'name' }[need] + ' first.'; i[need].focus(); return false; }
        done({ name: v('name'), phones: v('phone') ? [v('phone')] : [], emails: v('email') ? [v('email')] : [], picture: '' });
      }]], closed);
    }
    function unique(list) { var seen = {}; return (list || []).map(function (x) { return String(x).trim(); }).filter(function (x) { var k = x.replace(/[\s().-]/g, '').toLowerCase(); if (!k || seen[k]) return false; return seen[k] = true; }); }
    function open() {
      navigator.contacts.getProperties().then(function (can) {
        return navigator.contacts.select(['name', 'tel', 'email', 'icon'].filter(function (k) { return can.indexOf(k) >= 0; }), { multiple: false });
      }).then(function (list) {
        var c = list && list[0]; if (off) return;
        if (!c) { closed(); return; }
        var out = { name: String((c.name || [])[0] || ''), phones: unique(c.tel), emails: unique(c.email), picture: '' }, icon = (c.icon || [])[0];
        if (!icon) { picked(out); return; }
        var r = new FileReader(); r.onerror = function () { picked(out); }; r.onload = function () { out.picture = r.result; picked(out); }; r.readAsDataURL(icon);
      }).catch(function (e) {
        if (off) return;
        if (e && e.name === 'SecurityError') cover = card('Choose a person', 'This app wants to open your contacts. It only gets the person you choose.', [], [['Open contacts', open]], closed);
        else type();
      });
    }
    setTimeout(function () { if (off) return; if (navigator.contacts && navigator.contacts.select && window.top === window) open(); else type(); }, 0);
    return { send: function () {}, stop: function () { off = true; cover(); } };
  }

  /* ---- sharing ---- */
  function toFile(o) { // a data: link as a file
    var m = /^data:([^;,]*)([^,]*),([^]*)$/.exec(String(o.file || '')); if (!m) return null;
    var text; try { text = /;base64/i.test(m[2]) ? atob(m[3]) : unescape(m[3]); } catch (e) { return null; }
    var bytes = new Uint8Array(text.length), type = m[1] || 'text/plain';
    for (var i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
    var name = String(o.name || '').split('/').pop().replace(/[\\:*?"<>|]/g, '').trim() || 'file';
    if (!/\.\w+$/.test(name)) name += '.' + ({ 'image/jpeg': 'jpg', 'text/plain': 'txt', 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'image/svg+xml': 'svg' }[type] || (type.split('/')[1] || 'bin').replace(/\W.*/, ''));
    return new File([bytes], name, { type: type });
  }
  function save(file) {
    var a = make('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
  }
  function visit(url) { // in the builder a new tab keeps the project safe
    if (!inside && !/^https/.test(url)) { location.href = url; return; }
    var a = make('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.click();
  }
  function share(o, tell) {
    var off = false, cover = function () {}, text = String(o.text || ''), file = o.file ? toFile(o) : null, what = {};
    function done(d) { if (!off) { off = true; cover(); tell(d); } }
    function closed() { done({ closed: true }); }
    if (text) what.text = text;
    if (file) what.files = [file];
    function own() { // for browsers that cannot share, or cannot share this kind of file
      var code = encodeURIComponent(text), ways = [];
      if (file) ways.push(['Save ' + file.name, function () { save(file); done({ shared: true }); }]);
      if (text) ways.push(['Copy the words', function () { write(text, function (ok) { done(ok ? { shared: true } : { problem: 'The words could not be copied.' }); }); }],
        ['Email', function () { visit('mailto:?body=' + code); done({ shared: true }); }], ['WhatsApp', function () { visit('https://wa.me/?text=' + code); done({ shared: true }); }]);
      cover = card('Share', text.slice(0, 300) || file.name, [], ways, closed);
    }
    function go() {
      navigator.share(what).then(function () { done({ shared: true }); }, function (e) {
        if (off) return;
        if (e.name === 'AbortError') closed();
        else if (e.name === 'NotAllowedError' && !tapped()) ask(); else own();
      });
    }
    function ask() { cover = card('Share', text.slice(0, 300) || (file ? file.name : ''), [], [['Share', go]], closed); }
    setTimeout(function () {
      if (off) return;
      if (o.file && !file) done({ problem: 'That is not a file. Use a photo, a recording or a file from a FilePicker.' });
      else if (!text && !file) done({ problem: 'There is nothing to share.' });
      else if (!navigator.share || (navigator.canShare && !navigator.canShare(what))) own();
      else if (tapped()) go(); else ask();
    }, 0);
    return { send: function () {}, stop: function () { off = true; cover(); } };
  }

  /* ---- copying ---- */
  function write(text, done) {
    function old() { // the way that works without https
      var t = make('textarea', 'position:fixed;opacity:0'), was = document.activeElement, ok = false;
      t.value = text; document.body.append(t); t.select();
      try { ok = document.execCommand('copy'); } catch (e) { /* not possible */ }
      t.remove(); if (was && was.focus) was.focus(); done(ok);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { done(true); }, old); else old();
  }
  function copy(o, tell) {
    var off = false;
    write(String(o.text), function (ok) { if (!off) tell(ok ? { copied: true } : { problem: 'The words could not be copied. Use this block when a button is tapped.' }); });
    return { send: function () {}, stop: function () { off = true; } };
  }

  var kinds = { contact: contact, share: share, copy: copy };
  return { kinds: Object.keys(kinds), start: function (kind, options, tell) { return kinds[kind](options || {}, tell); } };
}
