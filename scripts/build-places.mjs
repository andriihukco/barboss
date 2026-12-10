// Builds server/data/places.json (every Ukrainian settlement with a Ukrainian name) from two GeoNames files (CC-BY 4.0, geonames.org):
//   node scripts/build-places.mjs <UA.txt of export/dump> <UA.txt of export/dump/alternatenames>
// The result is committed; run this only to refresh it. Row: [geonameId, name, oblast, raion, lat, lon, population, kind] (kind 0 village, 1 town, 2 city).
import { readFileSync, writeFileSync } from 'node:fs';

const [mainPath, altPath] = process.argv.slice(2);
if (!mainPath || !altPath) { console.error('usage: node scripts/build-places.mjs <UA.txt> <alternatenames/UA.txt>'); process.exit(1); }
const rows = readFileSync(mainPath, 'utf8').split('\n').filter(Boolean).map((l) => l.split('\t'));
// The Ukrainian name of a place. GeoNames tags some romanisations as "uk", so a name must be Cyrillic. In order: preferred Ukrainian, any Ukrainian,
// then a Cyrillic name that has a letter only Ukrainian uses (і ї є ґ) from any language, then an untagged Cyrillic one that is not tagged Russian.
// Short and historic spellings are not used. Places with no such name are left out (a Russian-only name is never shown).
const CYR = /^[А-ЯҐЄІЇа-яґєії'’ʼ .-]+$/, UKL = /[іїєґІЇЄҐ]/;
const rank = new Map(), uk = new Map();
const offer = (id, name, r) => { if (!rank.has(id) || r < rank.get(id)) { rank.set(id, r); uk.set(id, name.trim()); } };
for (const l of readFileSync(altPath, 'utf8').split('\n')) {
  const [, id, lang, name, preferred, short, colloquial, historic] = l.split('\t');
  if (!name || !CYR.test(name.trim()) || short === '1' || colloquial === '1' || historic === '1') continue;
  if (lang === 'uk') offer(id, name, preferred === '1' ? 0 : 1);
  else if (UKL.test(name) && lang !== 'ru') offer(id, name, 2);
  else if (lang === '' && lang !== 'ru') offer(id, name, 3);
}
const clean = (n) => n.replace(/\s+(область|район|міська рада|міська громада)$/i, '').trim();
// Oblasts by GeoNames admin1 code, as a player writes them (the file's own names are a mix of English and Ukrainian).
const OBLAST = { '01': 'Черкаська обл.', '02': 'Чернігівська обл.', '03': 'Чернівецька обл.', '04': 'Дніпропетровська обл.', '05': 'Донецька обл.', '06': 'Івано-Франківська обл.', '07': 'Харківська обл.', '08': 'Херсонська обл.', '09': 'Хмельницька обл.', '10': 'Кіровоградська обл.', '11': 'Крим', '12': 'Київ', '13': 'Київська обл.', '14': 'Луганська обл.', '15': 'Львівська обл.', '16': 'Миколаївська обл.', '17': 'Одеська обл.', '18': 'Полтавська обл.', '19': 'Рівненська обл.', '20': 'Севастополь', '21': 'Сумська обл.', '22': 'Тернопільська обл.', '23': 'Вінницька обл.', '24': 'Волинська обл.', '25': 'Закарпатська обл.', '26': 'Запорізька обл.', '27': 'Житомирська обл.' };
const adm1 = new Map(Object.entries(OBLAST)), adm2 = new Map();
for (const r of rows) {
  if (r[7] === 'ADM2') { const n = clean(uk.get(r[0]) ?? ''); if (n) adm2.set(`${r[10]}.${r[11]}`, n); }
}
const oblasts = [...adm1.keys()].sort(), raions = [''], raionAt = new Map();
const KIND = { PPLC: 2, PPLA: 2, PPLA2: 1, PPLA3: 1, PPLA4: 0, PPL: 0, PPLL: 0 };
const out = [];
for (const r of rows) {
  const [id, , , , lat, lon, cls, code, , , a1, a2, , , pop] = r;
  if (cls !== 'P' || !(code in KIND) || !uk.has(id) || !adm1.has(a1)) continue;
  const name = uk.get(id).trim();
  const rn = adm2.get(`${a1}.${a2}`) ?? '';
  if (!raionAt.has(rn)) { raionAt.set(rn, raions.length); raions.push(rn); }
  const population = Number(pop) || 0;
  out.push([Number(id), name, oblasts.indexOf(a1), raionAt.get(rn), Math.round(Number(lat) * 1000) / 1000, Math.round(Number(lon) * 1000) / 1000, population, population >= 50000 || KIND[code] === 2 ? 2 : population >= 5000 || KIND[code] === 1 ? 1 : 0]);
}
out.sort((a, b) => b[6] - a[6] || a[1].localeCompare(b[1], 'uk'));
writeFileSync(new URL('../server/data/places.json', import.meta.url), JSON.stringify({ source: 'GeoNames (geonames.org), CC-BY 4.0', oblasts: oblasts.map((c) => adm1.get(c)), raions, places: out }));
console.log(`${out.length} places, ${oblasts.length} oblasts, ${raions.length} raions`);
