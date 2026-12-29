/*
 * big-blocks.js - blocks that change size, blocks that hold other blocks, and matrices.
 * Load it after more-blocks.js, and use its kit: add() for simple blocks, custom() for the rest.
 *
 * Names such as "item" are real JavaScript parameters or `let` names, so they only exist
 * inside their own block, even when a variable of the app has the same name.
 */
(function () {
  var kit = SupertechBlocks.kit, add = kit.add, custom = kit.custom, stacks = kit.stacks, starter = kit.starter, menu = kit.menu;
  var LIST = kit.LIST, RECORD = kit.RECORD, ANY = kit.ANY, colours = kit.colours;
  var gen = javascript.javascriptGenerator, Order = javascript.Order, NONE = Order.NONE, CALL = Order.FUNCTION_CALL;
  Object.assign(colours, { Matrix: '#283593', 'Local variables': '#AD5A00', 'Stored functions': '#8E24AA' });

  /* ================= HELPERS ================= */
  function icon(sign) {
    return 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18"><rect width="18" height="18" rx="4" fill="#fff"/><path d="M4 9h10' + (sign === '+' ? 'M9 4v10' : '') + '" stroke="#1b1b3a" stroke-width="2.4"/></svg>');
  }
  /* A + or - on a block. `change` gets the block's extra state, and changes it. */
  function button(sign, words, change) {
    var image = new Blockly.FieldImage(icon(sign), 18, 18, words, function (field) {
      var b = field.getSourceBlock();
      if (!b || b.isInFlyout || b.workspace.options.readOnly) return;
      var was = JSON.stringify(b.saveExtraState()), state = JSON.parse(was);
      change(state); b.loadExtraState(state);
      var now = JSON.stringify(b.saveExtraState());
      if (now !== was) Blockly.Events.fire(new Blockly.Events.BlockChange(b, 'mutation', null, was, now)); // so it can be undone and saved
    });
    image.getText_ = function () { return ''; }; // so "Fewer rows" is not part of the block's words
    return image;
  }
  /*
   * A block with a row that can be repeated. row(block, i) adds row number i and gives back the
   * names of its inputs. The rows go before the input called `before`.
   */
  function grows(o) {
    return {
      setup: function (b, input) {
        b.count = 0; b.rows = [];
        b.saveExtraState = function () { return { count: b.count }; };
        b.loadExtraState = function (s) {
          var n = Math.max(o.least || 0, Math.min(o.most || 20, Math.round(Number(s && s.count) || 0)));
          while (b.count > n) { b.rows.pop().forEach(function (name) { b.removeInput(name); }); b.count--; }
          while (b.count < n) {
            var names = o.row(b, b.count); b.rows.push(names); b.count++;
            if (o.before) names.forEach(function (name) { b.moveInputBefore(name, o.before); });
          }
        };
        input.appendField(button('-', 'Fewer ' + o.words, function (s) { s.count--; })).appendField(button('+', 'More ' + o.words, function (s) { s.count++; }));
      },
      ready: function (b) { b.loadExtraState({ count: o.start === undefined ? 1 : o.start }); }
    };
  }
  function variable(name) { return new Blockly.FieldVariable(name); }
  function nameOf(b, g, field) { return g.getVariableName(b.getFieldValue(field)); }
  function value(b, g, input, fallback) { return g.valueToCode(b, input, NONE) || fallback; }
  function fresh(g, name) { return g.nameDB_.getDistinctName(name, Blockly.Names.NameType.VARIABLE); }
  function getter(name) { return { type: 'variables_get', fields: { VAR: { name: name, type: '' } } }; } // for the examples in the side menu
  function sum(op, a, b) { return { block: { type: 'math_arithmetic', fields: { OP: op }, inputs: { A: a, B: b } } }; }
  function test(op, a, b) { return { block: { type: 'logic_compare', fields: { OP: op }, inputs: { A: a, B: b } } }; }
  function rightClick(b) { // "create get item" when a block with a name is right-clicked
    if (Blockly.Extensions.isRegistered('contextMenu_newGetVariableBlock')) Blockly.Extensions.apply('contextMenu_newGetVariableBlock', b, false);
  }

  /* ================= SCREEN AND LOOPS ================= */
  custom('Loops', 'record_each', function () {
    this.appendValueInput('R').appendField('for each name').appendField(variable('name'), 'VAR').appendField('and value').appendField(variable('value'), 'VAL').appendField('in record');
    this.appendStatementInput('DO'); stacks(this); rightClick(this);
  }, function (b, g) {
    var r = fresh(g, 'record'), k = fresh(g, 'key');
    return '{\nconst ' + r + ' = ' + value(b, g, 'R', '{}') + ';\nfor (const ' + k + ' of Object.keys(' + r + ')) {\nlet ' + nameOf(b, g, 'VAR') + ' = ' + k + ';\n{\nlet ' + nameOf(b, g, 'VAL') + ' = ' + r + '[' + k + '];\n' +
      g.addLoopTrap(g.statementToCode(b, 'DO'), b) + '}\n}\n}\n';
  });
  Blockly.libraryBlocks.loops.loopTypes.add('record_each');
  custom('Loops', 'do_result', function () {
    this.appendStatementInput('DO').appendField('do'); this.appendValueInput('OUT').appendField('then give'); this.setOutput(true);
    this.setTooltip('Runs the blocks, then gives the value. Use it where a value fits.');
  }, function (b, g) { return ['(function () {\n' + g.statementToCode(b, 'DO') + 'return ' + value(b, g, 'OUT', '""') + ';\n})()', CALL]; });
  custom('Loops', 'ignore_result', function () {
    this.appendValueInput('A').appendField('run, and ignore the answer of'); stacks(this);
  }, function (b, g) { return '(' + value(b, g, 'A', 'null') + ');\n'; });

  // "break" cannot jump out of blocks that run as their own function, so say so instead of breaking the whole app.
  var walls = { later_do: 1, do_result: 1, fn_do: 1, fn_give: 1 }, jump = gen.forBlock.controls_flow_statements;
  gen.forBlock.controls_flow_statements = function (b, g) {
    for (var p = b.getSurroundParent(); p; p = p.getSurroundParent()) {
      if (Blockly.libraryBlocks.loops.loopTypes.has(p.type)) break;
      if (walls[p.type]) return 'throw new Error("This block cannot leave a loop from inside another block that waits or gives a value.");\n';
    }
    return jump(b, g);
  };

  /* ================= MATH ================= */
  add('Math', 'bits', '%1 bitwise %2 %3', [['A', 6], ['S', menu(['and', 'or', 'xor'])], ['B', 3]], function (a, s, b) { return s === 'and' ? a & b : s === 'or' ? a | b : a ^ b; });
  add('Math', 'divide', '%1 of %2 ÷ %3', [['S', menu(['quotient', 'remainder', 'modulo'])], ['A', 17], ['B', 5]], function (s, a, b) { a = Number(a); b = Number(b); return s === 'quotient' ? Math.trunc(a / b) || 0 : s === 'remainder' ? a % b || 0 : ((a % b) + b) % b || 0; });
  add('Math', 'angle', 'change %1 from %2', [['A', 180], ['S', menu(['degrees to radians', 'radians to degrees'])]], function (a, s) {
    var full = s === 'radians to degrees' ? 360 : 2 * Math.PI, n = s === 'radians to degrees' ? a * 180 / Math.PI : a * Math.PI / 180;
    n = Number((((n % full) + full) % full).toFixed(12)); return s === 'radians to degrees' ? n % 360 : n >= Number(Math.PI.toFixed(12)) ? n - full : n;
  });
  add('Math', 'seed', 'set random seed to %1', [['A', 1]], function (n) { app.seed(n); }, 'do');
  add('Math', 'spread', '%1 of list %2', [['S', menu(['geometric mean', 'standard error'])], ['L', LIST]], function (s, l) {
    l = l.map(Number); var n = l.length;
    if (s === 'geometric mean') return n ? Number(Math.pow(l.reduce(function (a, b) { return a * b; }, 1), 1 / n).toFixed(12)) : 0;
    if (n < 2) throw new Error('Standard error needs a list with at least 2 numbers.');
    var mean = l.reduce(function (a, b) { return a + b; }, 0) / n;
    return Math.sqrt(l.reduce(function (a, b) { return a + (b - mean) * (b - mean); }, 0) / (n - 1)) / Math.sqrt(n);
  });

  /* ================= MATRIX: a list of rows, and each row is a list of numbers ================= */
  function matrix(op, a, b, c, d) {
    function sizes(m) { // [rows, columns, ...] or null if it is not a matrix
      if (!Array.isArray(m)) return m !== '' && m !== null && typeof m !== 'boolean' && isFinite(Number(m)) ? [] : null;
      if (!m.length) return null;
      var first = sizes(m[0]); if (!first) return null;
      return m.every(function (x) { return JSON.stringify(sizes(x)) === JSON.stringify(first); }) ? [m.length].concat(first) : null;
    }
    function real(m, flat) {
      var s = sizes(m);
      if (!s || !s.length || (flat && s.length !== 2)) throw new Error(flat && s && s.length ? 'This only works with a matrix that has rows and columns.' : 'This block needs a matrix. Every row must have the same number of numbers.');
      return s;
    }
    function each(m, fn) { return Array.isArray(m) ? m.map(function (x) { return each(x, fn); }) : fn(Number(m)); }
    function both(x, y, fn) { return Array.isArray(x) ? x.map(function (v, i) { return both(v, y[i], fn); }) : fn(Number(x), Number(y)); }
    function tidy(n) { return Number(n.toPrecision(13)) || 0; }
    function line(n, most, what) { n = Number(n); if (!(n >= 1 && n <= most && n % 1 === 0)) throw new Error('The matrix has no ' + what + ' ' + n + '.'); return n - 1; }
    function times(x, y) {
      if (x[0].length !== y.length) throw new Error('To multiply, the first matrix needs as many columns as the second has rows.');
      return x.map(function (r) { return y[0].map(function (_, j) { app.step(); return tidy(r.reduce(function (t, v, k) { return t + v * y[k][j]; }, 0)); }); });
    }
    function square(m) { var s = real(m, true); if (s[0] !== s[1]) throw new Error('This needs a square matrix, with as many rows as columns.'); return s[0]; }
    function unit(n) { return Array.from({ length: n }, function (_, i) { return Array.from({ length: n }, function (_, j) { return i === j ? 1 : 0; }); }); }
    function list(v) { return (Array.isArray(v) ? v : String(v).split(/[\s,]+/).filter(Boolean)).map(Number); }
    var s, n;
    if (op === 'is') { s = sizes(a); return !!s && s.length > 1; }
    if (op === 'fill') {
      s = list(a); if (!s.length || !s.every(function (x) { return x >= 1 && x % 1 === 0; }) || s.reduce(function (x, y) { return x * y; }, 1) > 100000) throw new Error('The sizes of a matrix must be whole numbers from 1 up, such as 2, 3, 2.');
      return (function build(i) { return i === s.length ? Number(b) || 0 : Array.from({ length: s[i] }, function () { return build(i + 1); }); })(0);
    }
    if (op === 'cell' || op === 'put') {
      var at = list(op === 'cell' ? a : b), m = op === 'cell' ? b : a; s = real(m);
      if (at.length !== s.length) throw new Error('This matrix has ' + s.length + ' sizes, so give ' + s.length + ' numbers for the place.');
      at.forEach(function (x, i) { x = line(x, s[i], i === 0 ? 'row' : i === 1 ? 'column' : 'place'); if (i < s.length - 1) m = m[x]; else at = x; });
      if (op === 'cell') return Number(m[at]);
      if (!isFinite(Number(c)) || c === '') throw new Error('A matrix can only hold numbers.');
      m[at] = Number(c); return;
    }
    if (op === 'line') { s = real(c, true); return a === 'row' ? c[line(b, s[0], 'row')].map(Number) : c.map(function (r) { return Number(r[line(b, s[1], 'column')]); }); }
    if (op === 'sizes') return real(a);
    if (op === 'sum') { // a is a matrix, b is + - or ×, c is a matrix or a number
      s = real(a);
      if (b === '×') return Array.isArray(c) ? (real(a, true), real(c, true), times(each(a, Number), each(c, Number))) : each(a, function (x) { if (!isFinite(Number(c)) || c === '') throw new Error('Multiply by a matrix or a number.'); return tidy(x * c); });
      if (String(real(c)) !== String(s)) throw new Error('To add or subtract, both matrices must be the same size.');
      return both(a, c, function (x, y) { return tidy(b === '+' ? x + y : x - y); });
    }
    if (op === 'power') {
      n = square(a); b = Number(b); if (!(b >= 0 && b % 1 === 0)) throw new Error('A matrix can only have a whole number power from 0 up.');
      var out = unit(n), base = each(a, Number);
      for (; b > 0; b = Math.floor(b / 2)) { app.step(); if (b % 2) out = times(out, base); if (b > 1) base = times(base, base); }
      return out;
    }
    if (op === 'turn') {
      if (a === 'inverse') {
        n = square(b); var big = 0, w = b.map(function (r, i) { return r.map(function (x) { big = Math.max(big, Math.abs(x)); return Number(x); }).concat(unit(n)[i]); });
        for (var i = 0; i < n; i++) {
          var p = i; for (var j = i + 1; j < n; j++) if (Math.abs(w[j][i]) > Math.abs(w[p][i])) p = j;
          if (Math.abs(w[p][i]) <= big * 1e-13) throw new Error('This matrix has no inverse.');
          var t = w[i]; w[i] = w[p]; w[p] = t; var k = w[i][i]; w[i] = w[i].map(function (x) { return x / k; });
          for (j = 0; j < n; j++) if (j !== i) { app.step(); k = w[j][i]; w[j] = w[j].map(function (x, q) { return x - k * w[i][q]; }); }
        }
        return w.map(function (r) { return r.slice(n).map(function (x) { return Math.abs(x) < 1e-13 ? 0 : tidy(x); }); });
      }
      s = real(b, true);
      return Array.from({ length: s[1] }, function (_, i) { return Array.from({ length: s[0] }, function (_, j) {
        return Number(a === 'transpose' ? b[j][i] : a === 'turned left' ? b[j][s[1] - 1 - i] : b[s[0] - 1 - j][i]);
      }); });
    }
  }
  Blockly.Blocks.matrix_new = { init: function () {
    var b = this; b.wide = b.tall = 0;
    this.appendDummyInput('TOP').appendField('matrix, rows').appendField(button('-', 'Fewer rows', function (s) { s.rows--; })).appendField(button('+', 'More rows', function (s) { s.rows++; }))
      .appendField('columns').appendField(button('-', 'Fewer columns', function (s) { s.columns--; })).appendField(button('+', 'More columns', function (s) { s.columns++; }));
    this.saveExtraState = function () { return { rows: b.tall, columns: b.wide }; };
    this.loadExtraState = function (s) {
      var size = function (n) { return Math.max(1, Math.min(10, Math.round(Number(n)) || 1)); }, rows = size(s && s.rows), columns = size(s && s.columns), i, j;
      for (i = b.tall; i > rows; i--) b.removeInput('R' + (i - 1));
      for (i = 0; i < rows; i++) {
        var made = i >= b.tall, input = made ? b.appendDummyInput('R' + i) : b.getInput('R' + i);
        for (j = made ? 0 : b.wide; j < columns; j++) input.appendField(new Blockly.FieldNumber(0), 'M' + i + '_' + j);
        for (j = made ? 0 : b.wide; j > columns; j--) input.removeField('M' + i + '_' + (j - 1));
      }
      b.tall = rows; b.wide = columns;
    };
    this.loadExtraState({ rows: 2, columns: 2 });
    this.setOutput(true); this.setColour(colours.Matrix); this.setTooltip('A matrix is a list of rows, so list blocks work on it too.');
  } };
  custom('Matrix', 'matrix_new', Blockly.Blocks.matrix_new.init, function (b) {
    var out = [];
    for (var i = 0; i < b.tall; i++) { out.push([]); for (var j = 0; j < b.wide; j++) out[i].push(Number(b.getFieldValue('M' + i + '_' + j))); }
    return [JSON.stringify(out), Order.ATOMIC];
  });
  var m = function (name, words, inputs, op, isDo) { add('Matrix', name, words, inputs, matrix, isDo, { as: 'matrix', op: op }); };
  m('mfill', 'matrix with sizes %1 full of %2', [['A', '2, 3, 2'], ['B', 0]], 'fill');
  m('mcell', 'number at row, column %1 of matrix %2', [['A', '1, 2'], ['M', LIST]], 'cell');
  m('mput', 'in matrix %1 at row, column %2 put %3', [['M', LIST], ['A', '1, 2'], ['B', 5]], 'put', 'do');
  m('mline', '%1 %2 of matrix %3', [['S', menu(['row', 'column'])], ['A', 1], ['M', LIST]], 'line');
  m('msizes', 'sizes of matrix %1', [['M', LIST]], 'sizes');
  m('msum', 'matrix %1 %2 %3', [['M', LIST], ['S', menu(['+', '-', '×'])], ['N', LIST]], 'sum');
  m('mpower', 'matrix %1 to the power %2', [['M', LIST], ['A', 2]], 'power');
  m('mturn', '%1 of matrix %2', [['S', [['inverse', 'inverse'], ['transpose', 'transpose'], ['quarter turn left', 'turned left'], ['quarter turn right', 'turned right']]], ['M', LIST]], 'turn');
  m('mis', '%1 is a matrix', [['A', ANY]], 'is');

  /* ================= TEXT ================= */
  registerFieldMultilineInput();
  custom('Text', 'text_lines', function () {
    this.appendDummyInput().appendField(new FieldMultilineInput('first line\nsecond line'), 'TEXT'); this.setOutput(true);
    this.setTooltip('Text with more than one line. Press Enter for a new line.');
  }, function (b) { return [JSON.stringify(b.getFieldValue('TEXT')), Order.ATOMIC]; });
  add('Text', 'hasmany', '%1 contains %2 of the words in list %3', [['A', 'I like idli and dosa'], ['S', menu(['any', 'all'])], ['L', LIST]], function (a, s, l) {
    var there = function (x) { return String(a).includes(String(x)); }; return s === 'any' ? l.some(there) : l.every(there);
  });
  add('Text', 'cut', 'split %1 %2 %3', [['A', 'red,green;blue'], ['S', [['at the first', 'first'], ['at the first of any in list', 'firstany'], ['at every', 'every'], ['at every one of any in list', 'any']]], ['B', ',']], function (a, s, at) {
    a = String(a); at = (Array.isArray(at) ? at : [at]).map(String).filter(function (x) { return x !== ''; });
    if (!at.length) return [a];
    var find = new RegExp(at.map(function (x) { return x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|')), hit = find.exec(a);
    if (s === 'every' || s === 'any') return a.split(find);
    return hit ? [a.slice(0, hit.index), a.slice(hit.index + hit[0].length)] : [a];
  });
  add('Text', 'swapall', 'in %1 replace every name in record %2 with its value, %3', [['A', 'cat and dog'], ['R', RECORD], ['S', menu(['longest name first', 'in the order of the record'])]], function (a, r, s) {
    var names = Object.keys(r).filter(Boolean); if (!names.length) return String(a);
    if (s === 'longest name first') names.sort(function (x, y) { return y.length - x.length; });
    return String(a).replace(new RegExp(names.map(function (x) { return x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|'), 'g'), function (x) { return r[x]; });
  });
  custom('Text', 'text_hidden', function () {
    this.appendDummyInput().appendField('scrambled text').appendField(new Blockly.FieldTextInput('secret'), 'TEXT'); this.setOutput(true);
    this.setTooltip('The words are not easy to see inside the exported app. A clever person can still find them, so do not trust it with real secrets.');
  }, function (b, g) {
    var f = g.provideFunction_('kit_unscramble', ['var ' + g.FUNCTION_NAME_PLACEHOLDER_ + ' = ' + function (t) { return t.replace(/..../g, function (h, i) { return String.fromCharCode(parseInt(h, 16) ^ (i * 2654435 + 40503 & 65535)); }); }.toString() + ';']);
    var out = b.getFieldValue('TEXT').split('').map(function (c, i) { return (c.charCodeAt(0) ^ (i * 4 * 2654435 + 40503 & 65535)).toString(16).padStart(4, '0'); }).join('');
    return [f + '(' + JSON.stringify(out) + ')', CALL];
  });

  /* ================= LISTS ================= */
  function table(op, v) { // tables as text, where commas split the columns
    function cell(x) { return '"' + (x === null || x === undefined ? '' : typeof x === 'object' ? JSON.stringify(x) : String(x)).replace(/"/g, '""') + '"'; }
    function line(r) { if (!Array.isArray(r)) throw new Error('Every row of the table must be a list.'); return r.map(cell).join(','); }
    if (op === 'row') return line(v);
    if (op === 'table') return v.map(line).join('\r\n');
    var out = [[]], word = '', inside = false, t = String(v).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').replace(/\n$/, '');
    if (t === '') return [];
    for (var i = 0; i < t.length; i++) {
      var c = t[i], row = out[out.length - 1];
      if (inside) { if (c !== '"') word += c; else if (t[i + 1] === '"') { word += c; i++; } else inside = false; }
      else if (c === '"' && !word.trim()) { inside = true; word = ''; }
      else if (c === ',') { row.push(word); word = ''; }
      else if (c === '\n') { row.push(word); word = ''; out.push([]); }
      else word += c;
    }
    out[out.length - 1].push(word);
    return op === 'readrow' ? out[0] : out;
  }
  add('Lists', 'csvrow', 'list %1 as one CSV row', [['L', LIST]], table, false, { as: 'csv', op: 'row' });
  add('Lists', 'csvtable', 'list of rows %1 as a CSV table', [['L', LIST]], table, false, { as: 'csv', op: 'table' });
  add('Lists', 'fromcsvrow', 'list from CSV row %1', [['A', 'Asha,90,Pune']], table, false, { as: 'csv', op: 'readrow' });
  add('Lists', 'fromcsvtable', 'list of rows from CSV table %1', [['A', 'name,marks']], table, false, { as: 'csv', op: 'readtable' });
  add('Lists', 'lookup', 'look up %1 in list of pairs %2 or if missing %3', [['K', 'name'], ['L', LIST], ['E', 'not found']], function (k, l, e) {
    for (var i = 0; i < l.length; i++) { if (!Array.isArray(l[i]) || l[i].length !== 2) throw new Error('Every item must be a pair: a list with two things.'); if (l[i][0] == k) return l[i][1]; }
    return e;
  });
  /* Blocks that run a rule for every item. parts are [words, field] pairs for the names. */
  function rule(type, words, names, slot, code, example, more) {
    custom('Lists', type, function () {
      var first = this.appendValueInput('L').appendField(words), self = this;
      if (more) more(this);
      var input = this.appendValueInput('DO');
      names.forEach(function (n, i) { input.appendField(n[0]).appendField(variable(n[1]), i ? 'VAR' + (i + 1) : 'VAR'); });
      input.appendField(slot); self.setOutput(true); rightClick(self); return first;
    }, function (b, g) {
      var list = g.valueToCode(b, 'L', Order.MEMBER) || '[]', args = names.map(function (n, i) { return nameOf(b, g, i ? 'VAR' + (i + 1) : 'VAR'); }).join(', ');
      return [code(list, 'function (' + args + ') { app.step(); return ' + value(b, g, 'DO', '""') + '; }', b, g), CALL];
    }, example);
  }
  rule('list_map', 'new list from', [['for each', 'item']], 'make', function (l, f) { return l + '.map(' + 'function (x) { return (' + f + ')(x); })'; }, { DO: sum('MULTIPLY', { block: getter('item') }, starter(2)) });
  rule('list_filter', 'only keep from list', [['each', 'item']], 'where', function (l, f) { return l + '.filter(function (x) { return (' + f + ')(x); })'; }, { DO: test('GT', { block: getter('item') }, starter(10)) });
  rule('list_reduce', 'turn list', [['for each', 'item'], ['and the', 'answer so far']], 'the answer becomes', function (l, f, b, g) { return l + '.reduce(function (sofar, x) { return (' + f + ')(x, sofar); }, ' + value(b, g, 'START', '0') + ')'; },
    { START: starter(0), DO: sum('ADD', { block: getter('answer so far') }, { block: getter('item') }) }, function (b) { b.appendValueInput('START').appendField('into one answer, starting with'); });
  rule('list_sort', 'sort list', [['so that', 'a'], ['comes before', 'b']], 'when', function (l, f) { return l + '.slice().sort(function (x, y) { var f = ' + f + '; return f(x, y) ? -1 : f(y, x) ? 1 : 0; })'; }, { DO: test('LT', { block: getter('a') }, { block: getter('b') }) });
  rule('list_sortkey', 'sort list', [['by looking at each', 'item']], 'and using its', function (l, f, b, g) {
    var f2 = g.provideFunction_('kit_sortkey', ['var ' + g.FUNCTION_NAME_PLACEHOLDER_ + ' = ' + function (list, key) {
      return list.map(function (x) { return [key(x), x]; }).sort(function (p, q) { var x = p[0], y = q[0]; return typeof x === 'string' || typeof y === 'string' ? String(x).localeCompare(String(y)) : x - y; }).map(function (p) { return p[1]; });
    }.toString() + ';']);
    return f2 + '(' + l + ', ' + f + ')';
  }, { DO: { block: { type: 'text_length', inputs: { VALUE: { block: getter('item') } } } } });

  /* ================= RECORDS ================= */
  function path(op, data, way, v) { // a way is a list, or text such as people.1.name
    var steps = Array.isArray(way) ? way : String(way).split('.').map(function (s) { return s.trim(); }).filter(Boolean);
    function has(o, k) { return Array.isArray(o) ? k >= 1 && k <= o.length && k % 1 === 0 : !!o && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k); }
    function look(o, k) { return Array.isArray(o) ? o[k - 1] : o[k]; }
    if (op === 'walk') {
      return steps.reduce(function (found, k) {
        var next = [];
        found.forEach(function (o) {
          app.step();
          if (k === app.all || k === '*') { if (o && typeof o === 'object') Object.keys(o).forEach(function (x) { next.push(o[x]); }); } else if (has(o, k)) next.push(look(o, k));
        });
        return next;
      }, [data]);
    }
    if (op === 'set') {
      var last = steps[steps.length - 1]; if (!steps.length) throw new Error('The path is empty.');
      steps.slice(0, -1).forEach(function (k) { if (!has(data, k)) throw new Error('The path stops at "' + k + '", because it is not there.'); data = look(data, k); });
      if (Array.isArray(data)) { if (!has(data, last)) throw new Error('The list has no item ' + last + '.'); data[last - 1] = v; }
      else if (data && typeof data === 'object') { if (last !== '__proto__') data[last] = v; } else throw new Error('The path stops before "' + last + '".');
      return;
    }
    for (var i = 0; i < steps.length; i++) { if (!has(data, steps[i])) return v; data = look(data, steps[i]); }
    return data;
  }
  add('Records', 'pathget', 'in %1 get what is at path %2 or if missing %3', [['R', RECORD], ['P', 'school.name'], ['E', 'not found']], path, false, { as: 'path', op: 'get' });
  add('Records', 'pathset', 'in %1 at path %2 put %3', [['R', RECORD], ['P', 'school.name'], ['V', 'Pune']], path, 'do', { as: 'path', op: 'set' });
  add('Records', 'pathwalk', 'list from %1 of everything at path %2', [['R', RECORD], ['P', 'people.*.name']], path, false, { as: 'path', op: 'walk' });
  add('Records', 'pathall', 'every item (for a path)', [], function () { return app.all; });
  function pairs(op, v) {
    if (op === 'out') return Object.keys(v).map(function (k) { return [k, v[k]]; });
    var out = {};
    v.forEach(function (p) { if (!Array.isArray(p) || p.length !== 2) throw new Error('Every item must be a pair: a list with two things.'); if (p[0] !== '__proto__') out[p[0]] = p[1]; });
    return out;
  }
  add('Records', 'topairs', 'record %1 as a list of pairs', [['R', RECORD]], pairs, false, { as: 'pairs', op: 'out' });
  add('Records', 'frompairs', 'record from list of pairs %1', [['L', LIST]], pairs, false, { as: 'pairs', op: 'in' });
  add('Records', 'copyrecord', 'copy of record %1', [['R', RECORD]], function (r) { return JSON.parse(JSON.stringify(r)); });
  var fields = grows({ words: 'values', start: 3, most: 40, row: function (b, i) {
    b.appendValueInput('K' + i).appendField('name').setAlign(Blockly.inputs.Align.RIGHT); b.appendValueInput('V' + i).appendField('=').setAlign(Blockly.inputs.Align.RIGHT);
    return ['K' + i, 'V' + i];
  } });
  custom('Records', 'record_make', function () {
    fields.setup(this, this.appendDummyInput().appendField('record with')); this.setOutput(true); this.setInputsInline(false); fields.ready(this);
  }, function (b, g) {
    var f = g.provideFunction_('kit_pairs', ['var ' + g.FUNCTION_NAME_PLACEHOLDER_ + ' = ' + pairs.toString() + ';']), out = [];
    for (var i = 0; i < b.count; i++) out.push('[' + value(b, g, 'K' + i, '""') + ', ' + value(b, g, 'V' + i, '""') + ']');
    return [f + '("in", [' + out.join(', ') + '])', CALL];
  }, { K0: starter('name'), V0: starter('Asha'), K1: starter('marks'), V1: starter(90), K2: starter('city'), V2: starter('Pune') });

  /* ================= LOCAL VARIABLES ================= */
  var names = ['name', 'other', 'third', 'fourth', 'fifth'];
  var locals = function (before) { return grows({ words: 'names', least: 1, most: 20, before: before, row: function (b, i) {
    b.appendValueInput('V' + i).appendField(i ? 'and' : 'local').appendField(variable(names[i] || 'name' + (i + 1)), i ? 'VAR' + i : 'VAR').appendField('='); return ['V' + i];
  } }); };
  function local(b, i) { return i ? 'VAR' + i : 'VAR'; }
  var inDo = locals('DO'), inGive = locals('OUT');
  custom('Local variables', 'local_do', function () {
    inDo.setup(this, this.appendDummyInput().appendField('only in here')); this.appendStatementInput('DO').appendField('do'); inDo.ready(this); stacks(this); rightClick(this);
    this.setTooltip('Makes variables that only the blocks inside can see. They start again each time.');
  }, function (b, g) {
    var first = '', names = '', end = '';
    for (var i = 0; i < b.count; i++) { // every value is worked out before the first new name exists
      var t = fresh(g, 'start'); first += 'const ' + t + ' = ' + value(b, g, 'V' + i, '0') + ';\n'; names += '{\nlet ' + nameOf(b, g, local(b, i)) + ' = ' + t + ';\n'; end += '}\n';
    }
    return '{\n' + first + names + g.statementToCode(b, 'DO') + end + '}\n';
  }, { V0: starter(0) });
  custom('Local variables', 'local_give', function () {
    inGive.setup(this, this.appendDummyInput().appendField('only in here')); this.appendValueInput('OUT').appendField('give'); inGive.ready(this); this.setOutput(true); rightClick(this);
    this.setTooltip('Makes variables that only the “give” part can see.');
  }, function (b, g) {
    var args = [], values = [];
    for (var i = 0; i < b.count; i++) { args.push(nameOf(b, g, local(b, i))); values.push(value(b, g, 'V' + i, '0')); }
    return ['(function (' + args.join(', ') + ') { return ' + value(b, g, 'OUT', '""') + '; })(' + values.join(', ') + ')', CALL];
  }, { V0: starter(5), OUT: sum('MULTIPLY', { block: getter('name') }, { block: getter('name') }) });

  /* ================= STORED FUNCTIONS ================= */
  var needs = function (before) { return grows({ words: 'inputs', start: 1, before: before, row: function (b, i) {
    b.appendDummyInput('P' + i).appendField(i ? 'and' : 'input').appendField(variable(['x', 'y', 'z'][i] || 'input' + (i + 1)), local(b, i)); return ['P' + i];
  } }); };
  function inputsOf(b, g) { var out = []; for (var i = 0; i < b.count; i++) out.push(nameOf(b, g, local(b, i))); return out.join(', '); }
  var forDo = needs('DO'), forGive = needs('OUT');
  custom('Stored functions', 'fn_do', function () {
    forDo.setup(this, this.appendDummyInput().appendField('function')); this.appendStatementInput('DO').appendField('do'); forDo.ready(this); this.setOutput(true); this.setInputsInline(true); rightClick(this);
    this.setTooltip('A function with no name. Keep it in a variable or a list, and run it later.');
  }, function (b, g) { return ['(function (' + inputsOf(b, g) + ') {\n' + g.statementToCode(b, 'DO') + '})', Order.ATOMIC]; });
  custom('Stored functions', 'fn_give', function () {
    forGive.setup(this, this.appendDummyInput().appendField('function')); this.appendValueInput('OUT').appendField('give'); forGive.ready(this); this.setOutput(true); this.setInputsInline(true); rightClick(this);
    this.setTooltip('A function with no name that gives an answer. Keep it in a variable or a list, and run it later.');
  }, function (b, g) { return ['(function (' + inputsOf(b, g) + ') { return ' + value(b, g, 'OUT', '""') + '; })', Order.ATOMIC]; }, { OUT: sum('MULTIPLY', { block: getter('x') }, starter(2)) });
  [['fn_run', 'run'], ['fn_ask', 'answer of']].forEach(function (k, gives) {
    var args = grows({ words: 'inputs', start: 1, row: function (b, i) { b.appendValueInput('A' + i).appendField(i ? 'and' : 'with'); return ['A' + i]; } });
    function finish(b) { if (gives) b.setOutput(true); else stacks(b); b.setInputsInline(true); }
    function code(b, g, list) { var c = 'app.run(' + value(b, g, 'F', 'null') + ', ' + list + ')'; return gives ? [c, CALL] : c + ';\n'; }
    custom('Stored functions', k[0], function () {
      this.appendValueInput('F').appendField(k[1] + ' stored function'); args.setup(this, this.appendDummyInput()); args.ready(this); finish(this);
    }, function (b, g) { var out = []; for (var i = 0; i < b.count; i++) out.push(value(b, g, 'A' + i, '""')); return code(b, g, '[' + out.join(', ') + ']'); }, { A0: starter(5) });
    custom('Stored functions', k[0] + '_list', function () {
      this.appendValueInput('F').appendField(k[1] + ' stored function'); this.appendValueInput('L').appendField('with inputs from list'); finish(this);
    }, function (b, g) { return code(b, g, value(b, g, 'L', '[]')); });
  });
  add('Stored functions', 'fninputs', 'number of inputs of stored function %1', [['F', ANY]], function (f) { if (typeof f !== 'function') throw new Error('This block needs a stored function.'); return f.length; });
  function made(b) { // the functions of this app that are switched on
    var ws = b.workspace.targetWorkspace || b.workspace;
    return ws.getTopBlocks(false).filter(function (d) { return /^procedures_def/.test(d.type) && d.isEnabled(); });
  }
  custom('Stored functions', 'fn_pick', function () {
    var b = this, kept = '';
    var field = new Blockly.FieldDropdown(function () {
      var list = made(b).map(function (d) { return d.getFieldValue('NAME'); }); if (kept && list.indexOf(kept) < 0) list.push(kept); // it may not be loaded yet
      return list.length ? list.map(function (n) { return [n, n]; }) : [['(none)', '']];
    }, function (v) { kept = v; return v; });
    this.appendDummyInput().appendField('the function').appendField(field, 'FN'); this.setOutput(true);
    this.saveExtraState = function () { return { fn: field.getValue() }; };
    this.loadExtraState = function (s) { kept = String(s && s.fn || ''); field.getOptions(false); };
    this.renameProcedure = function (from, to) { if (field.getValue() !== from) return; kept = to; field.getOptions(false); field.setValue(to); }; // Blockly calls this
    this.setTooltip('One of your own functions, as a value that you can store or hand to another block.');
  }, function (b, g) {
    var name = b.getFieldValue('FN');
    if (made(b).some(function (d) { return d.getFieldValue('NAME') === name; })) return [g.getProcedureName(name), Order.ATOMIC];
    return ['(function () { throw new Error(' + JSON.stringify('There is no function called "' + name + '".') + '); })()', CALL];
  });
  custom('Stored functions', 'fn_named', function () {
    this.appendValueInput('N').appendField('the function called'); this.setOutput(true);
  }, function (b, g) {
    var f = g.provideFunction_('kit_fnnamed', ['var ' + g.FUNCTION_NAME_PLACEHOLDER_ + ' = ' + function (all, n) {
      var hit = all.find(function (p) { return p[0].toLowerCase() === String(n).trim().toLowerCase(); });
      if (!hit) throw new Error('There is no function called "' + n + '".'); return hit[1];
    }.toString() + ';']);
    return [f + '([' + made(b).map(function (d) { return '[' + JSON.stringify(d.getFieldValue('NAME')) + ', ' + g.getProcedureName(d.getFieldValue('NAME')) + ']'; }).join(', ') + '], ' + value(b, g, 'N', '""') + ')', CALL];
  }, { N: starter('do something') });

  /* ================= ANY PART ================= */
  add('Any part', 'partname', 'name of part %1', [['P', ANY]], function (p) { return app.nameOf(p); });
})();
