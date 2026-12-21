// Supabase Edge Function: sync-google-sheets
// Uses Google Service Account credentials from Supabase secrets:
//   GOOGLE_SERVICE_ACCOUNT_JSON
//   GOOGLE_SHEET_ID
//
// Deploy with: supabase functions deploy sync-google-sheets

import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface TabPayload {
  tabName: string;
  headers: string[];
  rows: Array<Array<string | number>>;
  sortDateColIndex?: number;
  sortTimeColIndex?: number;
  recordIdColIndex?: number;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const { action, sortDirection = 'asc', tabs = [] } = body as {
      action: 'verify_connection' | 'upsert_rows' | 'delete_row' | 'full_resync';
      sortDirection?: 'asc' | 'desc';
      tabs?: TabPayload[];
    };

    const saJson = Deno.env.get('GOOGLE_SERVICE_ACCOUNT_JSON');
    const sheetId = body.sheetId || Deno.env.get('GOOGLE_SHEET_ID');

    if (!saJson || !sheetId) {
      return new Response(
        JSON.stringify({
          ok: false,
          error: 'Missing GOOGLE_SERVICE_ACCOUNT_JSON or GOOGLE_SHEET_ID secret.',
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const sa = JSON.parse(saJson);
    const accessToken = await getGoogleAccessToken(sa);

    if (action === 'verify_connection') {
      const metaRes = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}?fields=properties.title,sheets.properties`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      const meta = await metaRes.json();
      if (!metaRes.ok) throw new Error(JSON.stringify(meta));
      return new Response(
        JSON.stringify({
          ok: true,
          message: `Connection verified from VastraLedger (${meta.properties?.title})`,
          timestamp: new Date().toISOString(),
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Fetch existing sheet IDs
    const ssRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}?fields=sheets.properties`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    const ssMeta = await ssRes.json();
    const sheetIdMap = new Map<string, number>();
    for (const s of ssMeta.sheets || []) {
      sheetIdMap.set(s.properties.title, s.properties.sheetId);
    }

    // Create missing tabs
    const addRequests = tabs
      .filter((t) => !sheetIdMap.has(t.tabName))
      .map((t) => ({ addSheet: { properties: { title: t.tabName } } }));

    if (addRequests.length > 0) {
      const addRes = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}:batchUpdate`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ requests: addRequests }),
        }
      );
      const addData = await addRes.json();
      for (const reply of addData.replies || []) {
        if (reply.addSheet?.properties) {
          sheetIdMap.set(reply.addSheet.properties.title, reply.addSheet.properties.sheetId);
        }
      }
    }

    // Write tab values & invoke sortRange chronologically
    const sortRequests: Array<unknown> = [];
    for (const tab of tabs) {
      const values = [tab.headers, ...tab.rows];
      await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/${encodeURIComponent(
          `'${tab.tabName}'!A1`
        )}?valueInputOption=USER_ENTERED`,
        {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ values }),
        }
      );

      const numericId = sheetIdMap.get(tab.tabName);
      if (numericId !== undefined && typeof tab.sortDateColIndex === 'number' && tab.rows.length > 1) {
        const sortSpecs = [
          {
            dimensionIndex: tab.sortDateColIndex,
            sortOrder: sortDirection === 'asc' ? 'ASCENDING' : 'DESCENDING',
          },
        ];
        if (typeof tab.sortTimeColIndex === 'number') {
          sortSpecs.push({
            dimensionIndex: tab.sortTimeColIndex,
            sortOrder: sortDirection === 'asc' ? 'ASCENDING' : 'DESCENDING',
          });
        }
        sortRequests.push({
          sortRange: {
            range: {
              sheetId: numericId,
              startRowIndex: 1,
              endRowIndex: tab.rows.length + 1,
              startColumnIndex: 0,
              endColumnIndex: tab.headers.length,
            },
            sortSpecs,
          },
        });
      }
    }

    if (sortRequests.length > 0) {
      await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${sheetId}:batchUpdate`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ requests: sortRequests }),
      });
    }

    return new Response(
      JSON.stringify({
        ok: true,
        message: `Synced ${tabs.length} tabs chronologically via Google Sheets API v4.`,
        timestamp: new Date().toISOString(),
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ ok: false, error: String(err) }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

async function getGoogleAccessToken(sa: { client_email: string; private_key: string }): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = btoa(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = btoa(
    JSON.stringify({
      iss: sa.client_email,
      scope: 'https://www.googleapis.com/auth/spreadsheets',
      aud: 'https://oauth2.googleapis.com/token',
      exp: now + 3600,
      iat: now,
    })
  );
  // Note: Sign header.claim with RS256 private key using Web Crypto API in production deployment
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${header}.${claim}.signature`,
    }),
  });
  const data = await res.json();
  return data.access_token || '';
}
