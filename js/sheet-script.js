/*
 * sheet-script.js - the small Google Apps Script that lets a Spreadsheet part change a Google Sheet.
 * The app maker copies it into their own sheet, so no key is ever inside an app.
 * It runs at Google, not here: the functions below are only turned into text.
 */
window.SUPERTECH_SHEET_SCRIPT = (function () {
  /* eslint-disable no-undef */
  function doPost(e) {
    var lock = LockService.getScriptLock(), out;
    try {
      lock.waitLock(30000); // one phone at a time
      out = { data: work(JSON.parse(e.postData.contents)) };
    } catch (err) {
      out = { problem: String(err && err.message || err) };
    }
    lock.releaseLock();
    return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
  }
  function work(ask) {
    var book = SpreadsheetApp.getActiveSpreadsheet();
    if (ask.act === 'names') return book.getSheets().map(function (s) { return s.getName(); });
    if (ask.act !== 'read' && !CAN_CHANGE) throw new Error('This sheet can only be read.');
    if (ask.act === 'addSheet') { book.insertSheet(ask.sheet); return 0; }
    var sheet = ask.sheet ? book.getSheetByName(ask.sheet) : book.getSheets()[0];
    if (!sheet) throw new Error('There is no sheet called "' + ask.sheet + '".');
    if (ask.act === 'removeSheet') { book.deleteSheet(sheet); return 0; }
    if (ask.act === 'read') {
      if (!sheet.getLastRow()) return [];
      var range = sheet.getDataRange(), shown = range.getDisplayValues();
      return range.getValues().map(function (row, r) { // dates look the way they do in the sheet
        return row.map(function (v, c) { return Object.prototype.toString.call(v) === '[object Date]' ? shown[r][c] : v; });
      });
    }
    if (ask.act === 'removeRow') { sheet.deleteRow(ask.row); return ask.row; }
    if (ask.act === 'removeColumn') { sheet.deleteColumn(ask.column); return ask.column; }
    if (ask.act === 'wipe') { sheet.getRange(ask.ref).clearContent(); return 0; }
    var row = ask.row || 1, column = ask.column || 1, wide = 0;
    if (ask.act === 'addRow') row = sheet.getLastRow() + 1;
    else if (ask.act === 'addColumn') column = sheet.getLastColumn() + 1;
    else if (ask.act !== 'write') throw new Error('The script does not know how to do that. Copy the newest one from Supertech.');
    ask.values.forEach(function (r) { wide = Math.max(wide, r.length); });
    if (!wide) return 0;
    var values = ask.values.map(function (r) {
      return r.map(function (v) { return typeof v === 'string' && /^[=+]/.test(v) ? "'" + v : v; }); // what people type is never a formula
    });
    var rows = row + values.length - 1 - sheet.getMaxRows(), columns = column + wide - 1 - sheet.getMaxColumns();
    if (rows > 0) sheet.insertRowsAfter(sheet.getMaxRows(), rows);
    if (columns > 0) sheet.insertColumnsAfter(sheet.getMaxColumns(), columns);
    sheet.getRange(row, column, values.length, wide).setValues(values);
    return ask.act === 'addColumn' ? column : row;
  }
  return ['// Lets a Supertech app read and change this sheet.',
    '// Anyone who has the link of this script can do the same, so keep nothing private in the sheet.',
    'var CAN_CHANGE = true; // write false here if apps may only read', '', doPost.toString(), '', work.toString(), ''].join('\n').replace(/^ {2}/gm, '');
})();
