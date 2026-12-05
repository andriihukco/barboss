// Downloads the polymolly.dev models this game uses into .models/ (git-ignored).
// The licence allows using them inside the game, not republishing the raw files.
import { existsSync, readFileSync } from 'node:fs';
import { dir, download, sleep } from './polymolly.mjs';
const list = JSON.parse(readFileSync(new URL('./models.json', import.meta.url)));
for (const [key, item] of Object.entries({ ...list.characters, ...list.assets })) {
  if (existsSync(new URL(`${key}.glb`, dir))) continue;
  try {
    const info = await download(key, item);
    console.log('ok', key, info.tris, info.bytes, JSON.stringify(info.size_m));
  } catch (e) { console.log('FAIL', key, e.message); }
  await sleep(3.2); // at most 20 new builds a minute
}
