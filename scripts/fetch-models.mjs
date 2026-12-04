// Downloads the polymolly.dev models this game uses into .models/ (git-ignored).
// The licence allows using them inside the game, not republishing the raw files.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const UA = 'claude-code (coding agent)';
const list = JSON.parse(readFileSync(new URL('./models.json', import.meta.url)));
const dir = new URL('../.models/', import.meta.url);
mkdirSync(dir, { recursive: true });
const sleep = (s) => new Promise((r) => setTimeout(r, s * 1000));
async function call(name, args) {
  for (;;) {
    const r = await fetch('https://polymolly.dev/mcp', { method: 'POST', headers: { 'user-agent': UA, 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) });
    if (r.status === 429 || r.status === 503) { const w = Number(r.headers.get('retry-after')) || 30; console.log('waiting', w, 's'); await sleep(w); continue; }
    const j = await r.json(), text = j.result?.content?.[0]?.text ?? JSON.stringify(j);
    if (j.error || j.result?.isError) { const w = /retry[^0-9]*(\d+)/i.exec(text); if (w && Number(w[1]) < 120) { await sleep(Number(w[1])); continue; } throw new Error(text.slice(0, 400)); }
    return JSON.parse(text);
  }
}
for (const [key, item] of Object.entries({ ...list.characters, ...list.assets })) {
  const out = new URL(`${key}.glb`, dir);
  if (existsSync(out)) continue;
  try {
    const info = await call(item.clips ? 'build_character' : 'build_asset', item);
    const r = await fetch(info.url, { headers: { 'user-agent': UA } });
    if (!r.ok) throw new Error(`download ${r.status}`);
    writeFileSync(out, Buffer.from(await r.arrayBuffer()));
    const { url, licence, description, ...meta } = info;
    writeFileSync(new URL(`${key}.json`, dir), JSON.stringify(meta, null, 1));
    console.log('ok', key, info.tris, info.bytes, JSON.stringify(info.size_m));
  } catch (e) { console.log('FAIL', key, e.message); }
  await sleep(3.2); // at most 20 new builds a minute
}
