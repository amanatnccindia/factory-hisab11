export const APPS_SCRIPT_CODE_GS = `/**
 * VastraLedger — Google Sheets Chronological Sync Webhook (Apps Script)
 * 1. Open your Google Sheet -> Extensions -> Apps Script.
 * 2. Paste this script into Code.gs and change SYNC_SECRET below.
 * 3. Deploy -> New deployment -> Web app -> Execute as: Me -> Access: Anyone.
 * 4. Copy the Web App URL into VastraLedger Settings -> Google Sheets Sync.
 */

const SYNC_SECRET = 'CHANGE_ME_TO_A_STRONG_SECRET';
const NAVY_HEADER_BG = '#1E3246';
const IVORY_HEADER_FG = '#FAF9F6';

function doPost(e) {
  try {
    const payload = JSON.parse(e.postData.contents || '{}');
    if (payload.secret !== SYNC_SECRET) {
      return jsonResponse({ ok: false, error: 'Unauthorized: invalid SYNC_SECRET' });
    }
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const action = payload.action || 'ping';
    if (action === 'ping' || action === 'verify') {
      return jsonResponse({
        ok: true,
        message: 'Connection verified from ' + (payload.brandName || 'VastraLedger'),
        sheetName: ss.getName(),
        timestamp: new Date().toISOString(),
      });
    }
    if (action === 'full_resync') {
      const sortAsc = (payload.sortDirection || 'asc') === 'asc';
      (payload.tabs || []).forEach(function (tab) { writeTab(ss, tab, true, sortAsc); });
      return jsonResponse({ ok: true, message: 'Synced all tabs chronologically.' });
    }
    if (action === 'upsert') {
      const sortAsc = (payload.sortDirection || 'asc') === 'asc';
      writeTab(ss, payload.tab, false, sortAsc);
      return jsonResponse({ ok: true });
    }
    return jsonResponse({ ok: false, error: 'Unknown action: ' + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  }
}

function writeTab(ss, tab, replaceAll, sortAsc) {
  let sheet = ss.getSheetByName(tab.tabName) || ss.insertSheet(tab.tabName);
  const headers = tab.headers || [];
  const rows = tab.rows || [];
  if (replaceAll) {
    sheet.clearContents();
    sheet.getRange(1, 1, 1, headers.length).setValues([headers])
      .setBackground(NAVY_HEADER_BG).setFontColor(IVORY_HEADER_FG).setFontWeight('bold');
    sheet.setFrozenRows(1);
    if (rows.length) sheet.getRange(2, 1, rows.length, headers.length).setValues(rows);
  } else if (rows.length) {
    const idCol = typeof tab.recordIdColIndex === 'number' ? tab.recordIdColIndex : 0;
    const lastRow = sheet.getLastRow();
    const map = {};
    if (lastRow > 1) {
      sheet.getRange(2, idCol + 1, lastRow - 1, 1).getValues().forEach(function (v, idx) {
        map[String(v[0])] = idx + 2;
      });
    }
    rows.forEach(function (row) {
      const id = String(row[idCol] || '');
      if (id && map[id]) sheet.getRange(map[id], 1, 1, row.length).setValues([row]);
      else sheet.appendRow(row);
    });
  }
  const finalLastRow = sheet.getLastRow();
  if (typeof tab.sortDateColIndex === 'number' && finalLastRow > 2) {
    const specs = [{ column: tab.sortDateColIndex + 1, ascending: sortAsc }];
    if (typeof tab.sortTimeColIndex === 'number') specs.push({ column: tab.sortTimeColIndex + 1, ascending: sortAsc });
    sheet.getRange(2, 1, finalLastRow - 1, headers.length).sort(specs);
  }
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
`;
