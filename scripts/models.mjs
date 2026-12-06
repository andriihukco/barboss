#!/usr/bin/env node
// Search the polymolly.dev catalogue and put a model into the game in one command.
//
//   node scripts/models.mjs search kennel            find models (free tier only; --pro also lists pro ones)
//   node scripts/models.mjs kits                     themed kits
//   node scripts/models.mjs info <id>                settings, colourways, size, licence
//   node scripts/models.mjs add <id> [options]       download, pack and add it to the admin's hall catalogue
//
// search options: --type props|buildings|nature|fences-paths|figures|animals  --kit <kit>  --max-tris <n>  --limit <n>  --offset <n>  --pro
// add options:    --as <key> (name in the game; default: the id)  --label "Назва" (Ukrainian name shown to the admin)
//                 --kind seat|table|game|music|decor|storage|wall  --y <metres> (height of things that hang)
//                 --colourway <name>  --param key=value (repeatable)  --dry (show, change nothing)  --no-pack
//
// Only low-poly files under the Poly Molly Free License are added. The catalogue marks some recipes "pro", but that is
// about their HD editions: the low-poly file of every recipe comes with the Free License (checked 2026-12-06), so the
// licence text decides, not the tier.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { call, download } from './polymolly.mjs';

const MODELS = new URL('./models.json', import.meta.url), CATALOG = new URL('../src/game/plan-types.ts', import.meta.url);
const KINDS = ['seat', 'table', 'game', 'music', 'decor', 'storage', 'wall'];

function parse(argv) {
  const pos = [], opt = { param: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) { pos.push(a); continue; }
    const k = a.slice(2), flag = ['pro', 'dry', 'no-pack'].includes(k);
    if (flag) { opt[k] = true; continue; }
    const v = argv[++i];
    if (v === undefined) fail(`--${k} needs a value`);
    if (k === 'param') opt.param.push(v); else opt[k] = v;
  }
  return { pos, opt };
}
function fail(msg) { console.error(`error: ${msg}`); process.exit(1); }
const dims = (s) => `${s.x.toFixed(2)} × ${s.y.toFixed(2)} × ${s.z.toFixed(2)} m`;
const names = (list = {}) => (Array.isArray(list) ? list.map((c) => (typeof c === 'string' ? c : c.name ?? c.id)) : Object.keys(list)).filter(Boolean);

/** The kind of furniture, guessed from what the catalogue says about it. The admin can still be told otherwise with --kind. */
function guessKind(tags = [], id = '', type = '') {
  const words = `${id} ${tags.join(' ')}`.toLowerCase(), has = (re) => re.test(words);
  if (has(/\b(chair|stool|sofa|couch|bench|armchair|seat|throne)\b/)) return 'seat';
  if (has(/\b(table|desk|counter|bar)\b/)) return 'table';
  if (has(/\b(arcade|pinball|game|billiard|pool|foosball|crane|slot|machine)\b/) && !has(/vending/)) return 'game';
  if (has(/\b(piano|speaker|jukebox|music|hifi|guitar|drum|amp)\b/)) return 'music';
  if (has(/\b(shelf|cabinet|fridge|cooler|locker|wardrobe|crate|chest|vending|storage|cupboard)\b/)) return 'storage';
  if (has(/\b(poster|frame|painting|picture|rug|carpet|banner|mirror|clock)\b/)) return 'wall';
  return 'decor';
}

async function search({ pos, opt }) {
  const args = { query: pos.join(' '), limit: Number(opt.limit ?? 20) };
  if (!opt.pro) args.tier = 'free';
  if (opt.type) args.type = opt.type;
  if (opt.kit) args.kit = opt.kit;
  if (opt.offset) args.offset = Number(opt.offset);
  if (opt['max-tris']) args.maxTris = Number(opt['max-tris']);
  const r = await call('search_assets', args);
  const mine = new Set(Object.values(JSON.parse(readFileSync(MODELS)).assets).map((a) => a.id));
  console.log(`${r.results.length} of ${r.total}${opt.pro ? '' : ' (free tier)'}${r.next_offset ? `, more with --offset ${r.next_offset}` : ''}`);
  for (const a of r.results) console.log(`${mine.has(a.id) ? '✓' : ' '} ${a.id.padEnd(28)} ${a.name.padEnd(26)} ${String(a.tris).padStart(5)} tris  ${dims(a.size_m).padEnd(24)} ${a.tier.padEnd(4)} ${a.type}${a.kits.length ? ` · ${a.kits.join(', ')}` : ''}`);
  if (!r.results.length) console.log('nothing found: every word of the query must match the name, id, tags or kit; try fewer words');
}

async function kits() {
  const r = await call('list_kits', {}), list = r.kits ?? r;
  for (const k of list) console.log(`${k.id.padEnd(24)} ${String(k.parts).padStart(3)} parts  ${k.name}`);
}

async function info({ pos }) {
  if (!pos[0]) fail('info needs an asset id');
  const g = await call('get_asset', { id: pos[0] }), t = g.licence?.tier;
  console.log(`${g.id}: ${g.name} (${g.type}, ${g.family}) tier: ${t ?? 'unknown'}`);
  console.log(g.description);
  console.log(`size ${dims(g.defaults.size_m)}, ${g.defaults.tris} tris, kits: ${names(g.kits).join(', ') || 'none'}`);
  console.log(`colourways: ${names(g.colourways).join(', ') || 'none'}${g.default_colourway ? ` (default ${g.default_colourway})` : ''}`);
  console.log('settings (--param key=value):');
  for (const p of g.params) console.log(`  ${p.key.padEnd(14)} ${p.type.padEnd(8)} default ${JSON.stringify(p.default)}${p.options ? `  options: ${p.options.map((o) => o.value).join('|')}` : ''}${p.min !== undefined ? `  ${p.min}..${p.max}` : ''}`);
  console.log(`licence: ${g.licence?.licence ?? JSON.stringify(g.licence)}`);
}

function coerce(v) { return v === 'true' ? true : v === 'false' ? false : v !== '' && !Number.isNaN(Number(v)) ? Number(v) : v; }

async function add({ pos, opt }) {
  const id = pos[0];
  if (!id) fail('add needs an asset id (find one with: search <words>)');
  const key = opt.as ?? id;
  if (!/^[a-z0-9][a-z0-9-]*$/.test(key)) fail(`--as must be lowercase letters, digits and dashes, got "${key}"`);
  if (opt.kind && !KINDS.includes(opt.kind)) fail(`--kind must be one of ${KINDS.join(', ')}`);
  const list = JSON.parse(readFileSync(MODELS)), catalogue = readFileSync(CATALOG, 'utf8');
  if (list.assets[key] || list.characters[key]) fail(`"${key}" is already in models.json: pick another name with --as`);
  if (new RegExp(`model: '${key}'`).test(catalogue)) fail(`"${key}" is already in the hall catalogue: pick another name with --as`);

  const g = await call('get_asset', { id }), licence = g.licence?.licence ?? '';
  if (!/^Poly Molly Free License/.test(licence) || g.licence?.downloadable_now === false) fail(`${id} does not come with the Poly Molly Free License (${licence || 'no licence given'}): it stays out of the public game`);

  const item = { id };
  if (opt.param.length) {
    const known = new Map(g.params.map((p) => [p.key, p])); item.params = {};
    for (const kv of opt.param) {
      const [k, ...rest] = kv.split('='), p = known.get(k);
      if (!p || !rest.length) fail(`bad --param "${kv}": use key=value with one of ${[...known.keys()].join(', ')}`);
      if (p.options && !p.options.some((o) => String(o.value) === rest.join('='))) fail(`--param ${k} must be one of ${p.options.map((o) => o.value).join(', ')}`);
      item.params[k] = coerce(rest.join('='));
    }
  }
  if (opt.colourway) { const ok = names(g.colourways); if (!ok.includes(opt.colourway)) fail(`unknown colourway "${opt.colourway}"; choose ${ok.join(', ') || '(none)'}`); item.colourway = opt.colourway; }

  const kind = opt.kind ?? guessKind(g.tags ?? [], id, g.type), [w, d] = [g.defaults.size_m.x, g.defaults.size_m.z];
  console.log(`${id} → "${key}": ${g.name}, ${g.defaults.tris} tris, ${dims(g.defaults.size_m)}, kind ${kind}${opt.kind ? '' : ' (guessed)'}`);
  if (opt.dry) return console.log('dry run: nothing changed');

  const info = await download(key, item), size = [Math.round(info.size_m.x * 100) / 100, Math.round(info.size_m.z * 100) / 100];
  list.assets[key] = item;
  writeFileSync(MODELS, JSON.stringify(list, null, 1));

  const label = (opt.label ?? g.name).replace(/'/g, '’'), y = opt.y ?? (kind === 'wall' ? '1.5' : null);
  const line = `  { model: '${key}', label: '${label}', kind: '${kind}', size: [${size[0]}, ${size[1]}]${y ? `, y: ${Number(y)}` : ''} },`;
  const start = catalogue.indexOf('export const CATALOG: CatalogItem[] = ['), end = catalogue.indexOf('\n];', start);
  if (start < 0 || end < 0) fail('could not find the CATALOG list in src/game/plan-types.ts; add this line by hand:\n' + line);
  writeFileSync(CATALOG, `${catalogue.slice(0, end)}\n${line}${catalogue.slice(end)}`);
  console.log(`models.json: added "${key}"\nplan-types.ts: ${line.trim()}`);
  if (!opt.label) console.log('note: the label is English; pass --label "Назва" (or edit the line) so the admin sees a Ukrainian name');

  if (opt['no-pack']) return console.log('skipped packing: run `node scripts/pack-models.mjs` before trying it');
  const r = spawnSync(process.execPath, [new URL('./pack-models.mjs', import.meta.url).pathname], { stdio: 'inherit' });
  if (r.status !== 0) fail('packing failed; models.json and the catalogue were already changed, fix the cause and run `node scripts/pack-models.mjs`');
  console.log(`done. Open the admin plan editor, pick "${label}" under its kind, and place it. Then run npm run typecheck && npm run test:ci.`);
}

const cmds = { search, kits, info, add }, [cmd, ...rest] = process.argv.slice(2);
if (!cmds[cmd]) { console.log(readFileSync(new URL(import.meta.url), 'utf8').split('\n').filter((l) => l.startsWith('//')).map((l) => l.slice(3)).join('\n')); process.exit(cmd ? 1 : 0); }
await cmds[cmd](parse(rest));
if (!existsSync(MODELS)) fail('models.json is missing');
