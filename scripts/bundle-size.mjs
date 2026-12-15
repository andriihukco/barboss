// The JavaScript a player downloads before the first screen, compressed: everything in dist/assets except the chunks named in LATER,
// which load only when needed (the Admin panel for admins, the piano at the piano, the mirrors after the first screen, the maze and its panel when a player first opens a mirror,
// the first-person hands when a player first smokes or drinks, the cellar's shades and sounds on the first visit to the cellar, the skies upstairs and in the heavenly maze, the bus cabin on the first ride, the barman's pouring and the product pictures' models after the first screen, the shift screen when a player first steps behind the bar, the first-run screen (Onboard) when a new player first meets it, the info book (InfoBoard) when a player first opens it, the player map when its page of the book or the city step opens, the bar menu, shops, cash machine and sink when first opened, the board games and the launcher's pictures when the games are first opened, the screen of the company games when one is first played).
// The help texts of the games (HowToLoader) load when a player first opens «Як грати»; the «Грати з …» screen (PlayWith) when a player first clicks somebody.
// The bus timetable (BusSchedule), the hero editor (Editor) and «Моя кімната» (MyRoom), the karaoke, the wallet, the dice and arcade (Games) and the staff door (Staff) load when a player first opens them.
// The raid's other screens (RaidRound, RaidKit, RaidMap) load with a raid, the floor editor (FloorEditor) with the admin's room.
// The oak floor painter (wood-) loads when the browser is idle, after the first frame.
// Fails above the limit (default 570 kB: 575 until the raid screens and the floor editor were no longer counted; GitHub's gzip gives about 4 kB more than a Mac's; 7 kB more for the live television layer, its player and controls (the player itself loads later); before that 568 kB: 550, plus 7 kB of Three.js classes that the raid models need (GLTFLoader), plus 5 kB for the high-tier graphics: fur, fabric, glass and the quality setting, plus 3 kB for the raid HUD wiring in App: map, team bars, kill feed, lobby events), so a heavy dependency cannot slip in. Needs `npm run build` first. Usage: node scripts/bundle-size.mjs [limit in kB]
import { readdirSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const LATER = ['HowToLoader-', 'PlayWith-', 'cityMode-', 'CityRideHud-', 'citySound-', 'Admin-', 'wood-', 'raid-', 'arena-', 'RaidHud-', 'RaidLobby-', 'rules-', 'bench-', 'mazeworld-', 'MazeHud-', 'mirror-', 'Piano-', 'hand-', 'viewhand-', 'drinkHand-', 'shades-', 'heaven-', 'busride-', 'stairdecor-', 'raidmodels-', 'heldHand-', 'bareHands-', 'weaponHand-', 'bombHand-', 'corridordecor-', 'stairshaft-', 'hallframes-', 'Cameras-', 'Telly-', 'pump-', 'prepare-', 'goods-', 'Shift-', 'DrinkMenu-', 'menuSections-', 'Shop-', 'Vending-', 'Pharmacy-', 'Zoo-', 'Atm-', 'Dishwash-', 'BoardPlay-', 'Preview-', 'Company-', 'PuzzlePlay-', 'Party-', 'Onboard-', 'UkraineMap-', 'InfoBoard-', 'BusSchedule-', 'Editor-', 'MyRoom-', 'Karaoke-', 'Wallet-', 'Games-', 'Staff-', 'FloorEditor-', 'RaidRound-', 'RaidKit-', 'RaidMap-'];
const limit = Number(process.argv[2] ?? 570), dir = 'dist/assets';
let files;
try { files = readdirSync(dir).filter((f) => f.endsWith('.js')); } catch { console.error('Build first: npm run build'); process.exit(2); }
const later = (f) => LATER.some((p) => f.startsWith(p));
const sizes = files.map((f) => [f, gzipSync(readFileSync(`${dir}/${f}`), { level: 9 }).length]).sort((a, b) => b[1] - a[1]);
const total = sizes.filter(([f]) => !later(f)).reduce((a, [, n]) => a + n, 0) / 1000;
for (const [f, n] of sizes) console.log(`${(n / 1000).toFixed(0).padStart(5)} kB  ${f}${later(f) ? '  (later, not counted)' : ''}`);
console.log(`${total.toFixed(0)} kB gzip in total (limit ${limit} kB)`);
if (total > limit) { console.error(`First-screen JavaScript is ${total.toFixed(0)} kB gzip, above ${limit} kB. Lazy-load the new code or drop the dependency.`); process.exit(1); }
