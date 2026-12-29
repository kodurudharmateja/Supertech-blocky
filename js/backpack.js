/*
 * backpack.js - moves blocks around:
 *   1. the Backpack, which keeps blocks for other projects   2. blocks as pictures
 *   3. joining two projects
 * Load it after builder.js.
 *
 * A "pack" is { blocks, parts, screens }: some blocks, and the parts and screens they use.
 * A picture of blocks is a normal PNG with its pack written inside, so it can be opened again.
 */
(function () {
  var $ = function (id) { return document.getElementById(id); }, KEY = 'Supertech-backpack', MARK = 'Supertech-blocks';
  var toast = SupertechToast;
  function h(tag, props, kids) {
    var e = Object.assign(document.createElement(tag), props);
    (kids || []).forEach(function (k) { e.append(k); });
    return e;
  }

  /* Visit a saved block and every block inside or below it. */
  function walk(state, fn) {
    if (!state || typeof state !== 'object') return;
    fn(state);
    Object.keys(state.inputs || {}).concat('').forEach(function (k) {
      var join = k ? state.inputs[k] : state.next;
      if (join) { walk(join.block, fn); walk(join.shadow, fn); }
    });
  }

  /* ================= PACKS ================= */
  function pack(blocks) {
    var used = {}, seen = {}, project = Builder.project();
    var states = blocks.map(function (b) { return Blockly.serialization.blocks.save(b, { addCoordinates: true, addNextBlocks: blocks.length > 1, doFullSerialization: true }); });
    states.forEach(function (s) { walk(s, function (b) {
      var f = b.fields || {}; if (f.PART) used[f.PART] = 1; if (f.SHAPE) used[f.SHAPE] = 1; if (f.SCREEN) seen[f.SCREEN] = 1;
    }); });
    return { label: blocks[0].toString(60), blocks: states, name: project.name,
      parts: project.parts.filter(function (p) { return used[p.id]; }).map(function (p) { return { id: p.id, type: p.type, name: p.name, props: p.props }; }),
      screens: project.screens.filter(function (s) { return seen[s.id]; }).map(function (s) { return { id: s.id, name: s.name }; }) };
  }
  /* Put a pack in the open project. Parts it does not have yet are added. */
  function unpack(p) {
    if (!p || !Array.isArray(p.blocks) || !p.blocks.length) throw new Error('no blocks');
    var project = Builder.project(), ws = Builder.ws(), ids = {}, screens = {}, added = 0, lost = 0;
    var from = Builder.clean({ name: 'pack', parts: Array.isArray(p.parts) ? p.parts : [] }).parts; // a picture may come from anywhere
    Builder.stop();
    from.forEach(function (part) {
      var same = function (o) { return o.type === part.type && o.name === part.name; };
      var hit = project.parts.find(function (o) { return o.id === part.id && same(o); }) || project.parts.find(same);
      if (!hit) {
        Builder.add(part.type); added++;
        hit = Builder.selected();
        PARTS[part.type].props.forEach(function (d) { if (d.kind !== 'part' && d.key !== 'row' && d.key !== 'column') hit.props[d.key] = part.props[d.key]; });
        if (!project.parts.some(function (o) { return o.name === part.name; })) hit.name = part.name;
      }
      ids[part.id] = hit.id;
    });
    (Array.isArray(p.screens) ? p.screens : []).forEach(function (s) {
      var hit = s && (project.screens.find(function (o) { return o.id === s.id && o.name === s.name; }) || project.screens.find(function (o) { return o.name === s.name; }));
      if (s) screens[s.id] = (hit || { id: Builder.screen() }).id;
    });
    Builder.refresh();
    var view = ws.getMetricsManager().getViewMetrics(true), top = Infinity, left = Infinity, last = null;
    var states = JSON.parse(JSON.stringify(p.blocks));
    states.forEach(function (s) { left = Math.min(left, Number(s.x) || 0); top = Math.min(top, Number(s.y) || 0); });
    Blockly.Events.setGroup(true);
    states.forEach(function (s) {
      walk(s, function (b) {
        var f = b.fields; delete b.id; if (!f) return;
        if (f.PART) f.PART = ids[f.PART] || 'none'; if (f.SHAPE) f.SHAPE = ids[f.SHAPE] || 'none'; if (f.SCREEN) f.SCREEN = screens[f.SCREEN] || Builder.screen();
      });
      s.x = Math.round((Number(s.x) || 0) - left + view.left + view.width / 5); s.y = Math.round((Number(s.y) || 0) - top + view.top + view.height / 5);
      try { last = Blockly.serialization.blocks.append(s, ws, { recordUndo: true }); } catch (e) { lost++; }
    });
    Blockly.Events.setGroup(false);
    if (lost === states.length) throw new Error('nothing fits');
    Builder.mode(true); if (last && states.length === 1) Blockly.common.setSelected(last);
    toast('Blocks added' + (added ? ', with ' + added + ' new part' + (added > 1 ? 's' : '') : '') + (lost ? '. Some could not be added.' : ''));
  }

  /* ================= 1. THE BACKPACK ================= */
  function read() { try { var l = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
  function write(list) {
    try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) { toast('There is no room left in this browser.'); return false; }
    count(); return true;
  }
  function count() { var n = read().length; open.textContent = 'Backpack' + (n ? ' (' + n + ')' : ''); }
  function keep(blocks) { if (write([pack(blocks)].concat(read()))) toast('Put in the Backpack'); }
  function everything() { return Builder.ws().getTopBlocks(true).filter(function (b) { return !b.isShadow(); }); }
  function some(fn) { return function () { var all = everything(); if (all.length) fn(all); else toast('There are no blocks yet.'); }; }

  var open = h('button', { className: 'btn', onclick: function () { draw(); dialog.showModal(); } });
  var list = h('ul', { id: 'backpack-list' }), file = h('input', { type: 'file', accept: 'image/png' });
  var dialog = h('dialog', { id: 'backpack' }, [h('h2', { textContent: 'Backpack' }),
    h('p', { textContent: 'Blocks in here can go into any project in this browser. To put some in, right-click a block, or press and hold it, and choose “Put in the Backpack”.' }), list,
    h('div', { className: 'acts' }, [h('button', { className: 'btn', textContent: 'Put all my blocks in', onclick: some(function (all) { keep(all); draw(); }) })]),
    h('h3', { textContent: 'Blocks as a picture' }), h('p', { textContent: 'The picture remembers its blocks. Send it to a friend, and they can open it here to get the blocks.' }),
    h('div', { className: 'acts' }, [h('button', { className: 'btn', textContent: 'Save all my blocks as a picture', onclick: some(function (all) { dialog.close(); picture(all); }) }), h('label', { className: 'btn' }, ['Open a blocks picture', file])]),
    h('div', { className: 'dialog-end' }, [h('button', { className: 'btn', textContent: 'Close', onclick: function () { dialog.close(); } })])]);
  dialog.setAttribute('aria-label', 'Backpack'); document.body.append(dialog); document.querySelector('.find-bar').append(open); count();
  function draw() {
    var all = read();
    list.replaceChildren.apply(list, all.map(function (p, i) {
      var name = String(p.label || 'Blocks') + (p.blocks && p.blocks.length > 1 ? ' and ' + (p.blocks.length - 1) + ' more' : '');
      var out = h('button', { className: 'btn', textContent: 'Remove', onclick: function () { var l = read(); l.splice(i, 1); write(l); draw(); } }); out.setAttribute('aria-label', 'Remove ' + name);
      return h('li', {}, [h('span', {}, [h('strong', { textContent: name }), h('small', { textContent: 'from ' + String(p.name || 'a project') })]),
        h('div', {}, [h('button', { className: 'btn', textContent: 'Add to my app', onclick: function () { dialog.close(); bring(p); } }), out])]);
    }));
    if (!all.length) list.append(h('li', { textContent: 'It is empty.' }));
  }
  function bring(p) { try { unpack(p); } catch (e) { toast('Those blocks could not be added.'); } }

  function menu(id, words, fn) {
    Blockly.ContextMenuRegistry.registry.register({ id: id, weight: 7, scopeType: Blockly.ContextMenuRegistry.ScopeType.BLOCK, displayText: function () { return words; },
      preconditionFn: function (s) { return s.block.isInFlyout || s.block.workspace !== Builder.ws() ? 'hidden' : 'enabled'; }, callback: function (s) { fn([s.block]); } });
  }
  menu('backpackKeep', 'Put in the Backpack', keep); menu('backpackPicture', 'Save as a picture', picture);

  /* ================= 2. BLOCKS AS PICTURES ================= */
  function crc(bytes) {
    var c = 0xffffffff;
    for (var i = 0; i < bytes.length; i++) { c ^= bytes[i]; for (var k = 0; k < 8; k++) c = c & 1 ? c >>> 1 ^ 0xedb88320 : c >>> 1; }
    return (c ^ 0xffffffff) >>> 0;
  }
  function join(list) { return new Uint8Array(list.reduce(function (all, l) { return all.concat(Array.from(l)); }, [])); }
  function four(n) { return [n >>> 24, n >>> 16 & 255, n >>> 8 & 255, n & 255]; }
  /* A PNG is a row of chunks: length, name, data, check number. Ours goes just before the last one. */
  function hide(png, text) {
    var body = join([new TextEncoder().encode('iTXt' + MARK), [0, 0, 0, 0, 0], new TextEncoder().encode(text)]);
    return new Blob([png.slice(0, -12), join([four(body.length - 4), body, four(crc(body))]), png.slice(-12)], { type: 'image/png' });
  }
  function find(png) {
    var view = new DataView(png.buffer), word = function (a, b) { return new TextDecoder().decode(png.slice(a, b)); };
    for (var at = 8; at + 12 <= png.length;) {
      var size = view.getUint32(at), start = at + 8;
      if (word(at + 4, start) === 'iTXt' && word(start, start + MARK.length) === MARK) return JSON.parse(word(start + MARK.length + 5, start + size));
      at = start + size + 4;
    }
    return null;
  }
  function picture(blocks) {
    var ws = Builder.ws(), NS = 'http://www.w3.org/2000/svg', data = pack(blocks), one = blocks.length === 1;
    var root = document.createElementNS(NS, 'svg'), g = document.createElementNS(NS, 'g'), div = ws.getInjectionDiv();
    root.setAttribute('class', 'blocklySvg ' + div.className); root.style.cssText = 'position:absolute;left:-9999px;top:0;width:10px;height:10px;background:none';
    blocks.forEach(function (b) {
      var copy = b.getSvgRoot().cloneNode(true), next = one && b.getNextBlock();
      if (next) [].forEach.call(copy.children, function (c) { if (c.dataset && c.dataset.id === next.id) c.remove(); });
      if (one) copy.removeAttribute('transform');
      g.append(copy);
    });
    g.querySelectorAll('.blocklySelected, .problem').forEach(function (e) { e.classList.remove('blocklySelected', 'problem'); });
    root.append(g); div.append(root); // on the page for a moment, to measure it
    var box = g.getBBox(), pad = 12, w = Math.ceil(box.width + pad * 2), t = Math.ceil(box.height + pad * 2);
    root.remove(); root.removeAttribute('style');
    root.setAttribute('viewBox', [box.x - pad, box.y - pad, w, t].join(' ')); root.setAttribute('width', w); root.setAttribute('height', t);
    var css = [].map.call(document.querySelectorAll('style'), function (s) { return s.textContent; }).filter(function (t) { return /blockly/.test(t); }).join('\n');
    font().then(function (face) {
      var style = document.createElementNS(NS, 'style'); style.textContent = face + css + '\n.blocklySvg{background:none;position:static;outline:none}'; root.prepend(style);
      var img = new Image();
      img.onerror = function () { toast('The picture could not be made.'); };
      img.onload = function () {
        var k = Math.min(2, 8000 / w, 8000 / t), c = h('canvas', { width: Math.max(1, Math.round(w * k)), height: Math.max(1, Math.round(t * k)) }), draw = c.getContext('2d');
        draw.fillStyle = '#fff'; draw.fillRect(0, 0, c.width, c.height); draw.drawImage(img, 0, 0, c.width, c.height);
        c.toBlob(function (blob) {
          if (!blob) { toast('There are too many blocks for one picture.'); return; }
          blob.arrayBuffer().then(function (b) { Builder.download((one ? data.label.replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 40) || 'blocks' : Builder.project().name + ' blocks') + '.png', hide(new Uint8Array(b), JSON.stringify(data)), 'image/png'); });
        });
      };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(root));
    });
  }
  function font() { // a picture cannot use the page's fonts, so put the font inside
    return fetch('vendor/fonts/mukta-latin-600-normal.woff2').then(function (r) { return r.blob(); }).then(function (b) {
      return new Promise(function (yes) { var r = new FileReader(); r.onload = function () { yes('@font-face{font-family:Mukta;font-weight:600;src:url(' + r.result + ')}'); }; r.readAsDataURL(b); });
    }).catch(function () { return ''; }); // when the builder is opened from a folder
  }
  function load(f) {
    f.arrayBuffer().then(function (b) {
      var p = null; try { p = find(new Uint8Array(b)); } catch (e) { /* not ours */ }
      if (p) bring(p); else toast('That picture has no blocks inside. Some chat apps take them out, so send it as a file.');
    });
  }
  file.onchange = function () { var f = file.files[0]; file.value = ''; if (f) { dialog.close(); load(f); } };
  $('blocks-view').addEventListener('dragover', function (e) { if ([].indexOf.call(e.dataTransfer.types, 'Files') >= 0) e.preventDefault(); });
  $('blocks-view').addEventListener('drop', function (e) {
    var f = e.dataTransfer.files[0]; if (!f) return;
    e.preventDefault(); if (f.type === 'image/png') load(f); else toast('Drop a blocks picture here. Use Projects to open other files.');
  });

  /* ================= 3. JOINING TWO PROJECTS ================= */
  /* Copy every screen, part and block of another project into the open one. Names that are taken get a number. */
  window.SupertechJoin = function (raw) {
    var other = Builder.clean(JSON.parse(JSON.stringify(raw))), project = Builder.project(), ws = Builder.ws(), ids = {};
    function free(name, taken) { // "Button1" becomes "Button2" if it has to
      var base = name.replace(/\d+$/, '') || name, n = 2, out = name;
      while (taken[out.toLowerCase()]) out = base + n++;
      taken[out.toLowerCase()] = true; return out;
    }
    function names(list) { return list.reduce(function (o, n) { o[n.toLowerCase()] = true; return o; }, Object.create(null)); }
    Builder.stop(); Builder.saveNow();
    var taken = names(project.screens.map(function (s) { return s.name; })), partNames = names(project.parts.map(function (p) { return p.name; }));
    other.screens.forEach(function (s) { ids[s.id] = Builder.uid(); s.id = ids[s.id]; s.name = free(s.name, taken); });
    var partIds = {};
    other.parts.forEach(function (p) { partIds[p.id] = Builder.uid(); p.name = free(p.name, partNames); });
    other.parts.forEach(function (p) {
      p.id = partIds[p.id]; p.screen = ids[p.screen]; if (p.parent) p.parent = partIds[p.parent];
      PARTS[p.type].props.forEach(function (d) { if (d.kind === 'part') p.props[d.key] = partIds[p.props[d.key]] || ''; });
    });

    var mine = Blockly.serialization.workspaces.save(ws), theirs = other.blocks || {}, blocks = theirs.blocks && Array.isArray(theirs.blocks.blocks) ? theirs.blocks.blocks : [];
    var vars = {}, varNames = names((mine.variables || []).map(function (v) { return v.name; })), renamed = Object.create(null), funcs = Object.create(null), funcNames = Object.create(null);
    var each = function (list, fn) { list.forEach(function (b) { walk(b, fn); }); };
    each(mine.blocks ? mine.blocks.blocks : [], function (b) { if (/^procedures_def/.test(b.type)) funcNames[String(b.fields.NAME).toLowerCase()] = true; });
    var added = (theirs.variables || []).map(function (v) {
      var name = free(String(v.name), varNames); renamed[v.name] = name; vars[v.id] = Builder.uid();
      return Object.assign({}, v, { id: vars[v.id], name: name });
    });
    each(blocks, function (b) { if (/^procedures_def/.test(b.type)) funcs[b.fields.NAME] = free(String(b.fields.NAME), funcNames); });
    each(blocks, function (b) {
      var f = b.fields || {}, s = b.extraState; delete b.id;
      if (f.PART) f.PART = partIds[f.PART] || 'none'; if (f.SHAPE) f.SHAPE = partIds[f.SHAPE] || 'none'; if (f.SCREEN) f.SCREEN = ids[f.SCREEN] || other.screens[0].id;
      if (f.FN && funcs[f.FN]) f.FN = funcs[f.FN];
      if (/^procedures_def/.test(b.type)) f.NAME = funcs[f.NAME];
      Object.keys(f).forEach(function (k) { if (f[k] && typeof f[k] === 'object' && vars[f[k].id]) f[k] = { id: vars[f[k].id] }; });
      if (!s || typeof s !== 'object') return;
      if (s.fn && funcs[s.fn]) s.fn = funcs[s.fn];
      if (/^procedures_call/.test(b.type) && funcs[s.name]) s.name = funcs[s.name];
      if (Array.isArray(s.params)) s.params = s.params.map(function (p) { // names in a call, { name, id } in a function
        return typeof p === 'string' ? renamed[p] || p : Object.assign({}, p, { name: renamed[p.name] || p.name }, vars[p.id] ? { id: vars[p.id] } : {});
      });
    });
    var box = ws.getBlocksBoundingBox(), shift = ws.getTopBlocks(false).length ? Math.round(box.right) + 60 : 0; // beside the blocks that are here
    var left = blocks.reduce(function (n, b) { return Math.min(n, Number(b.x) || 0); }, Infinity);
    blocks.forEach(function (b) { b.x = (Number(b.x) || 0) + (shift ? shift - left : 0); });
    Builder.restore(Object.assign({}, project, {
      screens: project.screens.concat(other.screens), parts: project.parts.concat(other.parts),
      blocks: Object.assign({}, mine, { blocks: { languageVersion: 0, blocks: (mine.blocks ? mine.blocks.blocks : []).concat(blocks) }, variables: (mine.variables || []).concat(added) })
    }));
    toast('Joined. Undo takes it out again.');
  };
})();
