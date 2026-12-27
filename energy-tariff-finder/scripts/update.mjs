// Builds tariffs.json from the open feeds, the price cap table and (optionally) hand-checked prices.
//   node scripts/update.mjs              open feeds and price cap only: use this for a public site
//   node scripts/update.mjs --manual     also adds data/manual.json, for personal use
//   node scripts/update.mjs --from FILE  uses saved feed answers instead of the network, for testing
import { readFile, writeFile } from 'node:fs/promises';
import { FEEDS, REG, readFeed } from './feeds.mjs';
const here = new URL('..', import.meta.url), J = async p => JSON.parse(await readFile(new URL(p, here), 'utf8'));
const arg = k => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1] || true; };
const START = '2027-01-01T00:00:01Z'; // first day the page costs
const BRAND = { EON_NEXT: 'E.ON Next', SAINSBURYS: "Sainsbury's Energy", EDF: 'EDF', OCTOPUS_ENERGY: 'Octopus Energy', COOP_ENERGY: 'Co-op Energy' };
const LIMIT = [[5, 60], [0, 130], [2, 25], [0, 90]]; // believable p/kWh and p/day, electricity then gas
const warn = [], r3 = x => Math.round(x * 1000) / 1000;

const base = await J('data/base.json'), old = await J('tariffs.json').catch(() => ({ tariffs: [] }));
const saved = arg('--from') ? JSON.parse(await readFile(arg('--from'), 'utf8')) : null;
const results = await Promise.all(FEEDS.map(async f => {
  try { const r = saved ? saved.find(x => x.id === f.id) : await readFeed(f, START); if (!r?.out?.length) throw Error('no tariffs returned'); warn.push(...r.notes); return r; }
  catch (e) { warn.push(`${f.src}: not updated (${e.message}). Previous prices and their date kept.`); return null; } }));
if (results.every(r => !r)) { console.error('No feed could be read. Nothing was changed.\n' + warn.join('\n')); process.exit(1); }

const prev = new Map(old.tariffs.filter(t => t.code).map(t => [t.code, t]));
// Every capped tariff is stored as its distance from a plain standard variable tariff on the same day
const svt = results.flatMap(r => r?.out || []).filter(o => /^(NEXT_FLEX|EDF_STANDARD_VARIABLE)$/.test(o.code)).map(o => o.next || o.by)[0];
const months = o => { if (o.term) return o.term; const m = o.code.match(/_(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)(20\d\d)/); if (!m) return 0;
  const n = new Date(); return (+m[2] - n.getUTCFullYear()) * 12 + 'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ').indexOf(m[1]) - n.getUTCMonth(); };
const label = o => { const d = o.code.match(/-(\d\d)-(\d\d)-(\d\d)$/), n = o.name.replace(/^Sainsburys? /, ''); return d && !o.moves ? `${n} (${+d[3]} ${['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+d[2]]} 20${d[1]})` : n; };
const tariffs = [];
results.forEach((r, i) => {
  const src = FEEDS[i].src;
  if (!r) { tariffs.push(...old.tariffs.filter(t => t.src === src)); return; }
  for (const o of r.out) {
    if (/^(NEXT_FLEX|EDF_STANDARD_VARIABLE)$/.test(o.code)) continue; // the cap row already covers these
    const t = { supplier: BRAND[o.brand] || o.brand, name: label(o), type: 'fixed', months: months(o), exit: o.exit, src, checkedISO: r.checkedISO, code: o.code };
    const rates = o.moves ? o.next : o.by, was = prev.get(o.code);
    if (/^GO-/.test(o.code)) { t.type = 'ev'; t.name = t.name.replace(/ \(/, ', electric car ('); t.go = rates; }
    else {
      const odd = REG.filter(g => rates[g] && rates[g].some((v, k) => !(v >= LIMIT[k][0] && v <= LIMIT[k][1])));
      const jump = !o.moves && was?.by && REG.some(g => rates[g] && was.by[g] && [0, 2].some(k => Math.abs(rates[g][k] / was.by[g][k] - 1) > .2));
      if (odd.length || jump) { warn.push(`${o.code}: held back, ${odd.length ? 'a rate is outside the believable range' : 'a rate moved more than 20% on the same version'}`); if (was) tariffs.push(was); continue; }
      if (o.moves) {
        if (!svt) { if (was) tariffs.push(was); warn.push(`${o.code}: no standard variable tariff to compare with`); continue; }
        t.type = /track/i.test(o.name) ? 'tracker' : 'variable';
        t.offBy = Object.fromEntries(REG.filter(g => rates[g] && svt[g]).map(g => [g, rates[g].map((v, k) => { const d = r3(svt[g][k] - v); return Math.abs(d) < .02 ? 0 : d; })]));
      } else t.by = rates;
    }
    tariffs.push(t);
  }
});
// Tell the owner when the price cap table no longer matches what suppliers charge
if (svt) { const off = base.regions.filter(r => svt[r.id] && Math.abs(svt[r.id][0] - r.eu) > .3); if (off.length) warn.push('The price cap table in data/base.json no longer matches suppliers. Update it from Ofgem.'); }
if (arg('--manual')) tariffs.push(...await J('data/manual.json'));
tariffs.push({ supplier: 'Any capped supplier', name: 'Standard variable tariff', type: 'variable', months: 0, exit: 0, src: 'Ofgem price cap' });
await writeFile(new URL('tariffs.json', here), JSON.stringify({ ...base, updated: new Date().toISOString(), warnings: warn, tariffs }).replace(/\{"supplier"/g, '\n{"supplier"') + '\n');
console.log(`${tariffs.length} tariffs written.` + (warn.length ? '\nWarnings:\n- ' + warn.join('\n- ') : ' No warnings.'));
