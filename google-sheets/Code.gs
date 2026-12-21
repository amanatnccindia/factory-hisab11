/**
 * VastraLedger — Google Sheets Chronological Sync Webhook (Apps Script)
 * Zero-GCP-Setup alternative to Google Service Account Edge Function.
 *
 * Setup:
 * 1. Open your Google Sheet -> Extensions -> Apps Script.
 * 2. Replace Code.gs with this file.
 * 3. Set SYNC_SECRET below to a strong random phrase (and paste the same in VastraLedger Settings).
 * 4. Deploy -> New deployment -> Web app -> Execute as: Me -> Who has access: Anyone.
 * 5. Copy the Web App URL into VastraLedger -> Settings -> Google Sheets Sync.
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
      ensureSummaryTimestamp(ss, payload.brandName || 'VastraLedger');
      return jsonResponse({
        ok: true,
        message: 'Connection verified from ' + (payload.brandName || 'VastraLedger'),
        sheetName: ss.getName(),
        timestamp: new Date().toISOString(),
      });
    }

    if (action === 'full_resync') {
      const sortAsc = (payload.sortDirection || 'asc') === 'asc';
      const tabs = payload.tabs || [];
      tabs.forEach(function (tab) {
        writeTab(ss, tab, true, sortAsc);
      });
      ensureSummaryTimestamp(ss, payload.brandName || 'VastraLedger');
      return jsonResponse({
        ok: true,
        message: 'Full chronological resync completed for ' + tabs.length + ' tabs.',
        timestamp: new Date().toISOString(),
      });
    }

    if (action === 'upsert') {
      const sortAsc = (payload.sortDirection || 'asc') === 'asc';
      writeTab(ss, payload.tab, false, sortAsc);
      ensureSummaryTimestamp(ss, payload.brandName || 'VastraLedger');
      return jsonResponse({ ok: true, timestamp: new Date().toISOString() });
    }

    if (action === 'delete') {
      deleteRowByRecordId(ss, payload.tabName, payload.recordId, payload.recordIdColIndex || 0);
      return jsonResponse({ ok: true, timestamp: new Date().toISOString() });
    }

    return jsonResponse({ ok: false, error: 'Unknown action: ' + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  }
}

function getOrCreateSheet(ss, tabName, headers) {
  let sheet = ss.getSheetByName(tabName);
  if (!sheet) {
    sheet = ss.insertSheet(tabName);
  }
  if (headers && headers.length > 0 && sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    styleHeaderRow(sheet, headers.length);
  }
  return sheet;
}

function styleHeaderRow(sheet, colCount) {
  const headerRange = sheet.getRange(1, 1, 1, colCount);
  headerRange
    .setBackground(NAVY_HEADER_BG)
    .setFontColor(IVORY_HEADER_FG)
    .setFontWeight('bold')
    .setFontFamily('Arial')
    .setFontSize(10);
  sheet.setFrozenRows(1);
}

function writeTab(ss, tab, replaceAll, sortAsc) {
  const headers = tab.headers || [];
  const rows = tab.rows || [];
  const sheet = getOrCreateSheet(ss, tab.tabName, headers);

  if (replaceAll) {
    sheet.clearContents();
    if (headers.length > 0) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      styleHeaderRow(sheet, headers.length);
    }
    if (rows.length > 0) {
      sheet.getRange(2, 1, rows.length, headers.length).setValues(rows);
    }
  } else if (rows.length > 0) {
    const idCol = typeof tab.recordIdColIndex === 'number' ? tab.recordIdColIndex : 0;
    const lastRow = sheet.getLastRow();
    const existingIds = {};
    if (lastRow > 1) {
      const idVals = sheet.getRange(2, idCol + 1, lastRow - 1, 1).getValues();
      for (let i = 0; i < idVals.length; i++) {
        existingIds[String(idVals[i][0])] = i + 2;
      }
    }
    rows.forEach(function (row) {
      const rid = String(row[idCol] || '');
      if (rid && existingIds[rid]) {
        sheet.getRange(existingIds[rid], 1, 1, row.length).setValues([row]);
      } else {
        sheet.appendRow(row);
      }
    });
  }

  // Chronological sort by Date column (+ Time column if provided)
  const finalLastRow = sheet.getLastRow();
  if (typeof tab.sortDateColIndex === 'number' && finalLastRow > 2) {
    const specs = [{ column: tab.sortDateColIndex + 1, ascending: sortAsc }];
    if (typeof tab.sortTimeColIndex === 'number') {
      specs.push({ column: tab.sortTimeColIndex + 1, ascending: sortAsc });
    }
    sheet.getRange(2, 1, finalLastRow - 1, headers.length).sort(specs);
  }
}

function deleteRowByRecordId(ss, tabName, recordId, idCol) {
  const sheet = ss.getSheetByName(tabName);
  if (!sheet || sheet.getLastRow() < 2) return;
  const values = sheet.getRange(2, idCol + 1, sheet.getLastRow() - 1, 1).getValues();
  for (let i = values.length - 1; i >= 0; i--) {
    if (String(values[i][0]) === String(recordId)) {
      sheet.deleteRow(i + 2);
    }
  }
}

function ensureSummaryTimestamp(ss, brandName) {
  const sheet = getOrCreateSheet(ss, 'Summary (CA View)', ['Metric', 'Value', 'Notes']);
  const ist = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'dd MMM yyyy, hh:mm a') + ' IST';
  sheet.getRange('A1:C1').setValues([['Metric', 'Value', 'Notes']]);
  styleHeaderRow(sheet, 3);
  const existing = sheet.getLastRow();
  if (existing < 4) {
    sheet.getRange('A2:C4').setValues([
      ['Connection Status', 'Connection verified from ' + brandName, 'Apps Script Webhook'],
      ['Last Synced (IST)', ist, 'Auto-updated on sync'],
      ['Last Synced (UTC)', new Date().toISOString(), 'ISO 8601'],
    ]);
  }
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}
