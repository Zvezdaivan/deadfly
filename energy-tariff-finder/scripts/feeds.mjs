// Reads the open price feeds. Runs in Node 20+ (GitHub Actions) and in a browser console.
export const REG = 'ABCDEFGHJKLMNP'.split('');
export const FEEDS = [
  { id: 'eon', host: 'https://api.eonnext-kraken.energy', src: 'E.ON Next price feed',
    keep: /^(NEXT_(FIXED|SECURE_FIXED|LOWER_DAILY_FIXED)_\d+M_V\d+|NEXT_PLEDGE_TRACKER_\d+M_V\d+|NEXT_FLEX|SAINSBURYS_(FIX_AND_REWARD_FIXED|TRACK_AND_REWARD)_\d+M_V\d+)$/ },
  { id: 'edf', host: 'https://api.edfgb-kraken.energy', src: 'EDF price feed',
    keep: /^EDF_(SIMPLY_(FIXED|TRACKER)_\w+|STANDARD_VARIABLE)$/ },
  { id: 'oct', host: 'https://api.octopus.energy', src: 'Octopus price feed',
    keep: /^(OE-FIX-\d+M-[\d-]+|COOP-FIX-\d+M-[\d-]+|GO-FIX-12M-[\d-]+|VAR-[\d-]+|COOP-VAR-[\d-]+)$/ },
];
const r3 = x => Math.round(x * 1000) / 1000;
const get = async u => { for (let i = 0; ; i++) { try { const r = await fetch(u); if (!r.ok) throw Error(r.status + ' ' + u); return await r.json(); } catch (e) { if (i > 2) throw e; await new Promise(z => setTimeout(z, 800 * 2 ** i)); } } };
const all = async u => { const o = []; while (u) { const j = await get(u); o.push(...j.results); u = j.next && j.next.replace(/^http:/, 'https:'); } return o; };
const pool = async (xs, n, f) => { const o = []; let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < xs.length) { const k = i++; o[k] = await f(xs[k]); } })); return o; };
const live = (rows, now) => rows.filter(x => (!x.valid_from || x.valid_from <= now) && (!x.valid_to || x.valid_to > now));

// Direct Debit figure in force now; suppliers list other payment methods beside it
export const ddNow = (rows, now) => { const l = live(rows, now), d = l.find(x => x.payment_method === 'DIRECT_DEBIT') || l.find(x => !x.payment_method); return d ? d.value_inc_vat : null; };
// Newest version of each product family only
export const newest = ps => { const m = {}; for (const p of ps) { const f = p.code.replace(/[_-]V?\d+(-\d\d-\d\d)?$/i, ''); if (!m[f] || p.available_from > m[f].available_from) m[f] = p; } return Object.values(m); };

export async function readFeed(feed, start) {
  // Rates are taken for today and for the first day the page costs (start), whichever is later
  const now = new Date().toISOString(), at = start && start > now ? start : now, api = feed.host + '/v1/products/';
  const ps = newest((await all(api + '?is_business=false')).filter(p => feed.keep.test(p.code) && !p.is_business && !p.is_prepay && !p.is_restricted && !/test/i.test(p.code) && p.available_from <= now && (!p.available_to || p.available_to > now)));
  const out = [], notes = [];
  for (const p of ps) {
    const d = await get(api + p.code + '/'), go = /^GO-/.test(p.code), moves = p.is_variable || /TRACK/.test(p.code), by = {}, next = {}; let exit = 0;
    await pool(REG, 5, async g => {
      const pick = k => { const t = d[k]?.['_' + g]; return t && (t.direct_debit_monthly || t.varying || Object.values(t)[0]); };
      const e = pick('single_register_electricity_tariffs'), s = pick('single_register_gas_tariffs');
      if (!e || (!s && !go)) return;
      const rows = async (kind, t, what) => (await get(`${api}${p.code}/${kind}/${t.code}/${what}/`)).results;
      if (go) { const v = (await rows('electricity-tariffs', e, 'standard-unit-rates')).map(x => x.value_inc_vat); by[g] = [e.standing_charge_inc_vat, Math.max(...v), Math.min(...v)].map(r3); }
      else if (!moves && d.single_register_electricity_tariffs['_' + g].direct_debit_monthly) by[g] = [e.standard_unit_rate_inc_vat, e.standing_charge_inc_vat, s.standard_unit_rate_inc_vat, s.standing_charge_inc_vat].map(r3);
      else {
        const q = await Promise.all([rows('electricity-tariffs', e, 'standard-unit-rates'), rows('electricity-tariffs', e, 'standing-charges'), rows('gas-tariffs', s, 'standard-unit-rates'), rows('gas-tariffs', s, 'standing-charges')]);
        const a = q.map(x => ddNow(x, now)), b = q.map(x => ddNow(x, at));
        if (a.every(x => x > 0)) by[g] = a.map(r3); if (moves && b.every(x => x > 0)) next[g] = b.map(r3);
      }
      exit = ((e.exit_fees_inc_vat || 0) + (s?.exit_fees_inc_vat || 0)) / 100;
    });
    const got = Object.keys(by).length; if (got < 14) notes.push(`${p.code}: ${got} of 14 regions`);
    if (got) out.push({ code: p.code, name: p.display_name, brand: p.brand, moves, term: p.term, exit, by, ...(moves ? { next } : {}) });
  }
  return { id: feed.id, checkedISO: now.slice(0, 10), out, notes };
}
