// One way to talk to the polymolly.dev catalogue, shared by fetch-models.mjs and models.mjs.
import { mkdirSync, writeFileSync } from 'node:fs';

// The catalogue's terms ask automated clients to name themselves and give a way to reach whoever runs them.
const UA = 'BarBoss-models/1.0 (+https://www.barboss.bar)';
export const dir = new URL('../.models/', import.meta.url);
mkdirSync(dir, { recursive: true });
export const sleep = (s) => new Promise((r) => setTimeout(r, s * 1000));

/** Calls one tool of the catalogue's MCP server and waits politely when it asks to. */
export async function call(name, args) {
  for (;;) {
    const r = await fetch('https://polymolly.dev/mcp', { method: 'POST', headers: { 'user-agent': UA, 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) });
    if (r.status === 429 || r.status === 503) { const w = Number(r.headers.get('retry-after')) || 30; console.log('waiting', w, 's'); await sleep(w); continue; }
    const j = await r.json(), text = j.result?.content?.[0]?.text ?? JSON.stringify(j);
    if (j.error || j.result?.isError) { const w = /retry[^0-9]*(\d+)/i.exec(text); if (w && Number(w[1]) < 120) { await sleep(Number(w[1])); continue; } throw new Error(text.slice(0, 400)); }
    return JSON.parse(text);
  }
}

/** Builds one model and saves it as `.models/<key>.glb` with its details in `<key>.json`. Returns the details. */
export async function download(key, item) {
  const info = await call(item.clips ? 'build_character' : 'build_asset', item);
  const r = await fetch(info.url, { headers: { 'user-agent': UA } });
  if (!r.ok) throw new Error(`download ${r.status}`);
  writeFileSync(new URL(`${key}.glb`, dir), Buffer.from(await r.arrayBuffer()));
  const { url, licence, description, ...meta } = info;
  writeFileSync(new URL(`${key}.json`, dir), JSON.stringify(meta, null, 1));
  return info;
}
