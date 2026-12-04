// Every component in src/ui needs a story file with all five states. Older components are listed in .storybook/legacy.json, and that list may only shrink.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

const DIR = 'src/ui', LIST = '.storybook/legacy.json', STATES = ['Default', 'Hover', 'Active', 'Loading', 'Error'];
const all = readdirSync(DIR).filter((f) => f.endsWith('.tsx') && !f.endsWith('.stories.tsx')).map((f) => f.slice(0, -4));
const story = (name) => `${DIR}/${name}.stories.tsx`;
if (process.argv[2] === '--init' && !existsSync(LIST)) writeFileSync(LIST, `${JSON.stringify(all.filter((n) => !existsSync(story(n))), null, 2)}\n`);
const legacy = JSON.parse(readFileSync(LIST, 'utf8')), bad = [];

for (const name of all) {
  if (!existsSync(story(name))) { if (!legacy.includes(name)) bad.push(`${name}: add ${story(name)}`); continue; }
  if (legacy.includes(name)) bad.push(`${name}: has stories now, remove it from ${LIST}`);
  const text = readFileSync(story(name), 'utf8');
  for (const s of STATES) if (!new RegExp(`export const ${s}\\b|export \\{[^}]*\\bas ${s}\\b|// no ${s}: \\S`).test(text)) bad.push(`${name}: no ${s} story (or "// no ${s}: <reason>")`);
}
for (const name of legacy) if (!all.includes(name)) bad.push(`${name}: no longer exists, remove it from ${LIST}`);

if (bad.length) { console.error(`Stories are incomplete:\n- ${bad.join('\n- ')}`); process.exit(1); }
console.log(`${all.length - legacy.length} components have full stories; ${legacy.length} older ones are still waiting`);
