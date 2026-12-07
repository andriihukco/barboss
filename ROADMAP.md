# BarBoss roadmap

Technical audit of 4 December 2026, then the work in order. Sizes: S = under a day, M = 1 to 3 days, L = a week. Line numbers are from the day of the audit. No game logic was changed by it.

## What the audit found

Measured by posing the real rig in Node for all 28 outfits a player can wear.

| Problem | Evidence | Cause |
|---|---|---|
| Men float above chairs | up to 45 mm; most women 0 to 14 mm | Hip height is scaled from standing height, minus a fixed 0.46 (`Animator.ts:70`) |
| Dresses and aprons pass through the seat | 87 to 399 mm, 6 of 28 outfits | Skirt vertices follow the hips, not the thighs |
| Feet sink into the floor on sofas and armchairs | 20 mm | Seat data says 0.44 m, the cushions are at 0.46 m (`layout.ts:39-40`) |
| Glass hangs off the fingertips | Attached 100 mm from the wrist; the palm centre is at 50 to 63 mm | One fixed offset for every body and every item (`Sim.ts:122`) |
| Drink and cigarette miss the mouth | Closest approach: drink 7 to 22 cm, cigarette 22 to 31 cm (mouth position estimated) | Arm angles are typed in by hand; the arm IK in `reach.ts` is not used for this |
| Others do not see your drink | Remote players only ever get a cigarette (`Engine.ts`, `remote()`) | The held item is not in the network message |
| Faces never move | No morph targets and no facial bones | There is nothing to tone down: the 9 "emotions" are body gestures |
| Hands cannot grip | No finger bones | Needs new geometry, not an IK setting |
| Players cannot choose a room | The server puts each newcomer in the emptiest hall below 10 people and opens a new hall when all have 10 (`halls.ts`, `HALL_TARGET`) | No room identity, owner, or access rule |
| Side rooms are unfinished | `RoomManager` draws plain boxes; the portals are behind a draft switch | Separate idea that shares the word "room" |
| Health does not follow the player | Lungs and liver are in `localStorage` (`body.ts`) | Never moved to the database |

Already sound: wallet, stock, purchases, look, nickname and rating are saved in Postgres and checked by the server, and they survive reconnects.

## P0. Foundations

1. **Put the project in Git** (S). Public GitHub repository without the 3D models and music, whose licences forbid giving the files away. Branches `main` and `staging`, both protected, CI required.
2. **Connect Railway to the branches** (M). First give the build a private place to fetch `models.pack` and the music from, such as a Railway bucket: they are not in the public repository, and a deploy without the models is stopped by `check-env.mjs`. Then production follows `main`, staging follows `staging`, with "Wait for CI" on. Add the Storybook service with `/railway.storybook.toml` and `STAGING_AUTH`. Until then `scripts/deploy.sh` works as before and ignores these files.
3. **Fix the flaky `visits` test** (S). It sleeps 300 ms instead of waiting for the record, fails when test files run in parallel, and takes the three load tests down with it. CI runs the files one at a time for now.

## P1. Bodies and props

4. **Sit on the seat** (M, `technical-artist`). When a person is built, pose them seated once and store the distance from hip bone to the lowest thigh point. Seated hip height = seat height + that distance. Read seat heights from the furniture models when they are packed, instead of typing them. Seats never move, so this replaces raycasts with an exact value that costs nothing per frame.
   *Done when* a test shows every outfit within 10 mm of every kind of seat, and feet within 10 mm of the floor or foot rail.
5. **Skirts that bend** (M, `technical-artist`). In `pack-models.mjs`, share skirt vertices between the two thighs. *Done when* no outfit goes more than 20 mm into a seat.
6. **Hand sockets** (M, `technical-artist`). `RightHand` and `LeftHand` sockets at the palm, scaled to the body; each item declares its own grip point and angle. Bring drinks, cigarettes and the microphone to the mouth with `reach.ts`. *Done when* the rim comes within 20 mm of the lips for every outfit.
7. **Closed hand** (M, `technical-artist`). Generate a second, curled hand shape as a morph target and blend to it while something is held. Fingers on separate bones would mean re-rigging every model; not worth it at this size on screen.
8. **Show what others hold** (S, `gameplay-engineer`). Add the item to the movement message and check it on the server. Old clients ignore it.

## P1. Rooms

Design, to be detailed with `/plan-feature` before any code:

- **Rooms** are a table: `id`, `name`, `kind` (master, public, private), `owner`, `token_hash`, `created_at`. The master room always exists and keeps today's behaviour: about 10 people per hall (`HALL_TARGET`, never more than 24), with new halls opening as needed: 100 players are about 10 halls, 1 000 about 100.
- **Moving** happens on the open WebSocket with a `go` message. The client already clears and refills the scene each time it receives a `hall` message, so travelling needs no reload and no new session.
- **Library** shows public rooms with name and live player count, pushed to people who have it open.
- **Private rooms** use a 256-bit random token, stored only as a hash, replaceable by the owner. Joining is rate-limited.
- **Invite link:** use `/room/<id>#<token>`, not `?token=`. What follows `#` is never sent to the server, so it stays out of access logs, analytics and link previews.
- **Scale:** one process holds every room. The load test covers 1 000 players; beyond that, rooms have to be spread over several servers.

9. Server: room table, create, join, leave, `go`, and tests for access rules (L, `gameplay-engineer`).
10. Entry screen: join the master room or create a bar, public or private (M, `ui-designer`).
11. Rooms library and share sheet (M, `ui-designer`).
12. Save health and needs in the database (S, `gameplay-engineer`). The rest of the profile is already saved.

## P2. Faces and clothes

13. **Five expressions** (L, `technical-artist`): neutral, slight smile, laughing, listening, surprised. Eyes, brows and lips are already labelled in the face model, so morph targets can be generated from them. Blend with damping over about 250 ms and always return to neutral.
14. **Fewer gestures** (S). Cut the emotion menu from 9 to 5. Keep accepting the old ones from clients that have not updated.
15. **Attachment points** (M, `technical-artist`): head, face, neck, both wrists. Today accessories attach to the head only, and a hat replaces the hair. Watches become possible.
16. **Separate jackets** (L, needs art). Every outfit is one closed body, so a jacket over any shirt needs new models. Colouring the jacket layer separately already works.

## P3. Tidying

17. Stories for the 25 components in `.storybook/legacy.json`, a few with each UI change.
18. Primary buttons flash pale for 0.15 s on hover: the gradient switches off before the colour fades in (`index.css`, `.btn-primary:hover`).
19. ~~Remove code nobody imports~~ done (ChessGame, AssetManager, activities, ParticleEffects, AmbientEffects, NightclubLighting, heatmap, two unused asset scripts). Still open: decide whether the draft side rooms (`RoomManager`, `RoomPortal`) stay.
20. ~~Remove the outdated Cloudflare, Vercel and Supabase guides and the generated reports.~~ Done.

## Technical audit of 6 December 2026: logic, rendering, performance

This adds what the audit of 4 December left out. Line numbers are from commit `5ba05fb`. No game code was changed.

**How it was measured.** Apple M1 (8 GB), Chrome. The dev server (`vite`, real game server, PGlite in `.data`) ran from this worktree on port 3181, and the production build (`npm run build`, then `vite preview`) on port 3182 with `/api` sent to the dev server. Draw calls and triangles were counted by wrapping `drawElements`/`drawArrays` on the page's WebGL2 context and cross-checked with the `?test` panel, which reads `renderer.info`. "CPU per frame" is the time spent inside `requestAnimationFrame` callbacks (the engine's frame plus a small counting loop), not GPU time. Computer guests were added with the test panel's 10/24/50/80 buttons. Phone: headless Chromium at 390×844 with `Emulation.setCPUThrottlingRate` 4. Both browsers delivered `requestAnimationFrame` at about 30 Hz (the app's pane was hidden, and the headless browser runs at 30 Hz), so **frames per second are capped by the browser and are not the game's limit**; CPU time per frame is the number to read. Each load was run at least twice; the first cold run is dropped.

### Measured

| What | Desktop (M1) | Phone size, CPU ×4 |
|---|---|---|
| Bundle (production) | JS 1.60 MB raw, 504 kB gzip: `App` 237 kB, `three` 141 kB, `boot` 81 kB, `Admin` 42 kB (loaded only for the panel); CSS 28 kB gzip | same |
| `models.pack` | 1.49 MB on the wire (already gzip), 4.36 MB unpacked, parsed into one `ArrayBuffer` | same |
| Music | 6 MP3 files, 11.1 MB, streamed on demand | same |
| First contentful paint | 0.40 to 0.64 s | 0.44 to 0.46 s |
| `models.pack` downloaded (local network) | 1.9 to 2.4 s | 2.4 s |
| First WebGL draw | 2.7 to 3.6 s | 6.5 to 6.7 s |
| Scene ready (first frame over 30 draws) | 3.4 to 4.4 s | 8.2 to 8.4 s |
| Longest main-thread task during load | 1.5 to 1.9 s (sum of long tasks 3.6 to 4.1 s) | 5.6 to 5.8 s (sum 8.8 s) |
| Title screen | 52 draws, 196 k triangles, CPU 2.5 ms p50 | not measured |
| In the bar, alone | 76 draws, 199 k triangles, CPU 2.4 ms p50 | 50 to 65 draws, 180 to 203 k triangles |
| 10 guests | 83 draws, 253 k triangles, CPU 6.3 ms p50 | CPU 3.2 ms p50 at ×1; **17.2 ms p50, 30 ms p95 at ×4** |
| 24 guests | 120 draws, 317 k triangles, CPU 7.0 ms p50 | **23.5 ms p50, 37 ms p95** |
| 50 guests | 178 draws, 395 k triangles, CPU 4.3 ms p50 | not measured |
| 80 guests | 244 draws, 493 k triangles, **CPU 11.0 ms p50**, 14 ms p95 | **53.8 ms p50, 112 ms p95: 12 frames a second** |
| Cost of one more person | about 2.2 draws and 3 000 triangles (from 24 → 50 guests) | |
| JS heap, 24 guests, 2.5 minutes | 76 to 94 MB, no upward trend | 87 to 118 MB across the runs |
| GPU buffers, 24 guests, 2.5 minutes | 302 → 342 live buffers, textures flat at 23 to 25 | |
| GPU buffers after 10 → 24 → 50 → 80 → 10 guests | 62 more live buffers and 3 more textures than the first time at 10 | |
| One server-side pool shot (`shoot`, 40 break shots) | 11.4 ms p50 on the server's event loop | |

Already sound: the renderer caps the pixel ratio at 1.25 and lowers it when frames are slow (`Engine.ts:936-941`); the 2048² shadow map is redrawn only when something moves (`Engine.ts:161`, `1006`); there is no post-processing pass; people far away animate less often (`Sim.ts:212`); people use one shared material (`Person.ts:7`); matches between people (board, clock, result) live on the server, and hockey hands are clamped to the table and to a top speed (`hockey.ts:20`).

### What the audit found

| Problem | Evidence | Cause |
|---|---|---|
| A browser can pay itself for work it never did | `claim_reward` accepts `serve_perfect` (110 every 5 s), `serve_ok` (45 every 5 s), `duel_win` (35 every 20 s) and `karaoke` (70 every 90 s) from any logged-in player (`001_init.sql:43-45`, `012_house.sql:65-92`). Only matches, arcade and piano are refused (`social.ts:16`, `24`). A test confirms a browser may claim karaoke (`tests/barboss.test.ts:57`). The client calls them on its own say-so (`App.tsx:450`, `462`) | Serving, duels (rock-paper-scissors, arm wrestling, quick draw) and karaoke are judged in the browser; the server relays duel messages without knowing who won (`halls.ts:266-270`) and keeps only a cooldown. Serving is capped by the shared till, so it drains the house rather than printing money, but every claim still needs no proof |
| Arcade records and prizes are whatever the browser says | `arcade_finish` checks only `score <= rate * (seconds since start + 1)` (`013_games.sql:57`): wait 10 s, send 30 000, and pinball pays the arcade prize; wait an hour and the record board holds 10.8 million | The machines run in the browser; the server sees only the final number |
| Two accounts can farm match wins | A won game pays whenever `why === 'won'`, however short (`matches.ts:152`); tic-tac-toe can be won in 5 moves. Cooldowns are 20 to 60 s per kind, no daily cap (`001_init.sql:44-45`, `013_games.sql:2`). Wins also climb the "matches won" board (`013_games.sql:33-36`) | The only guard against collusion is "not the same `uid`" (`matches.ts:66`, `87`). Guest sessions cost one request (`app.ts:291`: 60 an hour per address) |
| Position is whatever the browser says | `s` messages are clamped to the map but not checked against walking speed (`halls.ts:201`). The bin (`social.ts:49-51`), the crossing fine (`social.ts:57`), the piano (`halls.ts:247`) and bikes (`halls.ts:220`) trust that position | No server-side movement model. Low stakes today; it matters once position decides money |
| Rate limits may all share one address in production (guess, not checked on Railway) | `limit()` keys on `x-real-ip`, else the socket address (`app.ts:82`); visits use `x-forwarded-for` first (`app.ts:137`). If Railway's proxy sends no `x-real-ip`, every player shares one bucket: 40 nickname checks a minute for the whole bar (`app.ts:226`) | Two different ways of reading the client address |
| No limit on the RPC endpoint itself | `/api/rpc/*` has no request limit, only per-reward cooldowns; every call does a session lookup and a database call (`app.ts:495-525`). `buy_cart` writes up to 9 activity rows per item, any number of items (`app.ts:168`) | Limits were added per feature, not at the door |
| One player can flood every hall's chat | The hall budget refills 5 messages a second with a burst of 12 (`halls.ts:193`); a chat line goes to every connected player in every hall (`halls.ts:68`, `94`) | The chat is shared by the whole bar, the budget is per message |
| A map grows with every player who ever ordered a song | `pending` is decremented to 0 and never deleted (`halls.ts:47`, `122`, `126`, `133`) | Small (one entry per `uid`), but it lives as long as the process |
| GPU memory leaks as people come and go | 62 buffers and 3 textures stay after one 10 → 80 → 10 cycle; 40 more buffers in 2.5 minutes at 24 guests (measured above) | Likely (read in code, not traced object by object): accessories (`extras.ts:3-31`, new geometry and material per wearer) are added to the head bone (`Person.ts:92-93`) but `Person.dispose` frees only the body geometry and skeleton (`Person.ts:97`); held props (cigarette, snowball) get new geometry and materials each time (`Sim.ts:151`, `153`) and are dropped without `dispose` (`Sim.ts:86`, `246`) |
| A crown or flower wreath costs 14 draws | Flower wreath: 13 petals and a leaf ring, one mesh each; crown: 7 spikes, 7 gems and a band (`extras.ts:7-9`, `24-26`) | Built from separate meshes instead of one merged geometry |
| The phone is CPU-bound with a full bar | ×4 CPU: 17 ms at 10 guests, 24 ms at 24, 54 ms at 80 (12 fps). Desktop: 11 ms at 80 | Every person is a skinned mesh animated on the CPU each frame (or every 0.05 to 0.12 s when far, `Sim.ts:212`), plus IK for hands (`Sim.ts:222-223`) and avoidance between all people (`Engine.ts:984`, `avoid`) |
| Loading freezes the page for seconds | Longest task 1.5 to 1.9 s on desktop, 5.6 to 5.8 s at ×4; scene ready at 8.2 s on the throttled phone | Likely: `warm()` draws the whole scene 4 times, every object visible and unculled, with a shadow-map update each time, in one synchronous call (`Engine.ts:242-248`); plus parsing the 4.36 MB pack and building geometry on the main thread (`pack.ts:18-29`) |
| The empty bar already draws 200 k triangles | 199 k triangles and 76 draws with nobody in it; each person adds only 3 k | Not broken down per object in this audit (next step, item 31) |
| Every frame allocates arrays of everyone | `[...this.remotes.values()].map(...)` twice and a fresh `everyone` array each frame (`Engine.ts:975`, `981`); `[...this.sims.values()]` in the crowd (`crowd.ts:112`) | Convenience; small garbage, but it runs 60 times a second |
| The TV intro draws the whole scene twice | While it plays, the full scene is rendered again into a render target (`Engine.ts:1007-1013`) | A camera view instead of a picture made once |
| A server pool shot blocks the event loop | 11 ms p50 per shot (measured above), on the one process that runs every hall (`pool.ts:96-104`, up to 12 000 steps) | Physics runs synchronously; acceptable at today's numbers, worth watching with many tables |
| Tests do not cover the riskiest parts | No test for: refusing client-claimed rewards (one test asserts the opposite, `tests/barboss.test.ts:57`), arcade scores near the limit, collusion between two accounts, `Matches` timeouts and leaving mid-game, `Halls` memory after everyone leaves, any disposal in `src/scene` or `src/models` (no test file there at all), rate limits behind a proxy, and the load time or frame cost (nothing fails when they get worse) | Tests were written per feature, around the happy path |

Two side notes from measuring, not game bugs: the dev servers on `localhost:3177` and `localhost:3181` share cookies (cookies ignore the port), so a second dev server on `localhost` answers 401 until it is opened as `127.0.0.1`; and after those 401s the onboarding's last button "Зайти в бар" did nothing and showed no error.

### Work

21. ~~**The server judges serving, duels and karaoke**~~ **Done (batch 1, [#143](https://github.com/andriihukco/barboss/pull/143), [#144](https://github.com/andriihukco/barboss/pull/144)).** (M, `gameplay-engineer`). Duels move into `server/matches.ts` like the board games (both throws or presses go to the server, it decides). Karaoke pays when the hall's `SingLine` saw the player's turn end normally, not when the browser says so. Serving pays only for an order the server handed out (an order id issued when a computer guest orders, claimed once). Then add `serve_*`, `duel_win`, `karaoke` to `SERVER_PAID` and change the test at `tests/barboss.test.ts:57` to expect a refusal.
    *Done when* `claim_reward` from a browser is refused for every kind, and a test shows each reward paid only after the server saw the act.
    *How it was done.* `SERVER_PAID` (`server/social.ts`) now holds every kind except `dishes`. A duel against a computer guest (the only paid duel: duels between two people pay nothing) runs in `server/matches.ts`: the browser says which sign it throws or that it tapped, the server throws for the guest, counts the taps (at most one every 80 ms) for five seconds by its own clock, picks the moment of the quick-draw cue and times the press, then pays through `prize('duel_win')`. A serving is paid against an order id the server hands out when a computer guest orders (`{t:'o'}`, at most 8 open, good for 10 minutes, not before 3 s): the server judges the mix itself (`judgeMix`) and pays once (`halls.ts`). Karaoke is paid when the singer ends the turn by their own hand after the hall heard the song for 20 seconds and the browser says the song went well (the score itself is the browser's: the microphone level cannot be checked). *Not closed:* `dishes` stays claimable by the browser, bounded by the dirty glasses the server counted, an 8 s cooldown and the daily cap; a script that plays the minigames itself (taps faster than a bot, answers the cue at once) still wins them, now at most 30 times a day.
22. **Arcade results that can be believed** (M, `gameplay-engineer`). **First step done (batch 1, #143/#144); replay deferred.** The browser sends its inputs (or a seed and the input log) and the server replays the game in `src/game/pinball.ts`/`arcade.ts`, which already have no rendering; until then, cap a record at what a strong human reached (from the current board) and pay the prize at most a few times a day.
    *Done when* a test that sends `rate × seconds` after waiting is refused, and a replayed real game is accepted.
    *How far it went.* Migration `038_reward_caps.sql`: the pinball rate is 1 000 points a second (was 3 000), a record may not exceed 1.5 times the best on the board (at least three times the prize goal on an empty board), and the arcade prize is paid five times a day. Tests: `tests/trust.test.ts`. **Deferred:** the replay itself (the server running `pinball.ts` on the input log): the three machines are timed by the browser's frame clock, and a replay needs a recorded input format and a deterministic step first. A cheater can still climb a board by 1.5 times per play.
23. ~~**Limits against farming**~~ **Done (batch 1, #143/#144).** (S, `gameplay-engineer`). A daily cap per reward kind in `claim_reward`/`prize`; no prize for a match against the same rival more than N times a day; record "matches won" only for paid wins.
    *Done when* tests show the caps, and two accounts playing each other 20 times earn no more than the cap.
    *How it was done.* `038_reward_caps.sql`: `rewards.daily` (30 for every kind, 5 for the arcade, 100 for the piano), a `reward_log` table, `rival_wins` (three paid wins a day against one rival), and "matches won" counts only paid wins. Two accounts trading 20 wins earn 3 paid wins each.
24. ~~**One way to read the client address, one limit at the door**~~ **Done (batch 1, #143/#144).** (S, `gameplay-engineer`). Check which header Railway sends (`x-forwarded-for` or `x-real-ip`), read it in one helper for both `limit()` and `address()`, and put a per-player limit on `/api/rpc/*` (for example 20 a second, burst 40). Cap `buy_cart` to the number of catalogue items.
    *Done when* a test behind a fake proxy shows two addresses in two buckets, and 100 RPCs in a second are refused after the burst.
    *How it was done.* `clientAddress()` in `server/app.ts` (`x-real-ip`, else the first `x-forwarded-for`, else the socket) is used by `limit()`, `address()` and the visit log; it logs once which header it read (never the address), so `railway logs` shows what Railway really sends. `/api/rpc/*` takes 20 calls a second per player, burst 40. `buy_cart` takes no more kinds of thing than the catalogue has.
25. ~~**Chat flood and the `pending` map**~~ **Done (batch 1, #143/#144).** (S, `gameplay-engineer`). A separate chat budget (for example 1 line a second, burst 3); delete `pending` entries that reach 0.
    *Done when* a test shows a sixth chat line in a second is dropped and `pending` is empty after every song is paid or released.
26. ~~**Free what people leave behind**~~ **Done (batch 2, [#147](https://github.com/andriihukco/barboss/pull/147), [#148](https://github.com/andriihukco/barboss/pull/148)).** (S, `technical-artist`). `Person.dispose` frees the accessory's geometries and materials (or accessories share cached ones); props share one cached geometry and material per kind and are removed on `hold(null)` and `dispose`.
    *Done when* the GPU buffer count (the same counter as above, or `renderer.info.memory.geometries`) is the same after ten 10 → 80 → 10 cycles as after the first, and a unit test checks `dispose` frees what `Person` made.
    *How it was done, and what the audit got wrong.* The accessory theory was wrong: accessories were already shared. The leaks were the things held in a hand: every glass, grip, cigarette and snowball built its own geometry and material, and `hold(null)` freed them only some of the time. `glass.ts` now caches one glass and one grip per kind (`cached()`), `scene/props.ts` shares the cigarette and the snowball, and shared resources are marked `userData.shared` so `dispose` (`drinkHand.ts`) leaves them alone. `tests/leaks.test.ts` checks that a hundred hands hold the same few geometries and materials, and that letting go of a person frees what they made (the `Person` test needs `models.pack`, so it is skipped in CI). *Measured* (`scripts/perf.mjs --cpu=4 --cycles=10`, Apple M1 with Metal, 390×844, CPU ×4): live buffers after ten 10 → 80 → 10 cycles were 1260, 1290, 1328, 1322, 1316, 1334, 1328, 1336, 1338, 1332. The count grows over the first three cycles while the shared caches fill (each new look of a guest adds one glass or grip) and then stays within ±12: **not exactly equal to the first cycle, flat from the third.** Before the fix only three cycles were measured (1304, 1306, 1312), so the before/after comparison for the trend is not as strong as it should be; the 80-guest figure fell from 1443 to 1399 buffers.
27. ~~**Merge accessories**~~ **Done (batch 2, #147/#148).** (S, `technical-artist`). Build each accessory as one geometry with vertex colours, like the body (`BufferGeometryUtils.mergeGeometries`).
    *Done when* every accessory is one draw.
    *How it was done.* `src/models/extras.ts`: `flatten()` merges each accessory (`mergeGeometries` with vertex colours) into one mesh, built once per kind; wearers get clones that share the geometry and material. A test counts one draw per accessory kind for the crown and the flower wreath (14 draws each before).
28. ~~**A cheaper crowd on phones**~~ **Measured, target already met; no code change (batch 3, [#151](https://github.com/andriihukco/barboss/pull/151), [#152](https://github.com/andriihukco/barboss/pull/152)).** (M, `gameplay-engineer`). Measure first with the Performance panel which of `animator.update`, `reach`, `avoid` and the skinning costs most at 80 guests; then: animate far or off-screen people at 10 to 15 Hz, skip IK beyond a few metres, and on coarse-pointer devices with slow frames show fewer computer guests (the bar can look full with 24).
    *Done when* 80 guests stay under 33 ms per frame at ×4 CPU on a 390×844 viewport, measured as above.
    *What was measured, and why nothing was changed.* `scripts/perf.mjs`, the same 390×844 touch viewport with CPU ×4, Chrome (Playwright) on the M1 with Metal. The test panel's "80" really creates 80 guests (panel reads "80 із 80"). Result: **80 guests cost 11.9 to 12.3 ms CPU per frame at p50 and 13.7 to 14.2 ms at p95** (empty bar 4.8 to 5 ms, 24 guests 7.3 to 8.2 ms), 106 to 117 draws and about 320 k triangles in the portrait view (the camera sees only part of the room). That is under the 33 ms the item asks for, so no animation-rate, IK or crowd-size change was made. **It does not reproduce the audit's 53.8 ms**: the audit's number was taken in a different browser setup (the first attempts here, on a software renderer, were also far slower), and this machine's real GPU path takes the drawing off the CPU. A CPU profile of the 80-guest window shows the page is idle or in the browser's own drawing code 95 % of the time and `Engine.tick` is 4 % of it, so there is no hot function to remove. If a real phone is slower than this, the next steps in the item stand (animate far people at 10 to 15 Hz, skip IK beyond a few metres, fewer guests on slow phones), but they were not built without a measurement that shows the need. `scripts/perf-check.sh` now guards the 24-guest number.
29. ~~**Load without a freeze**~~ **Done (batch 3, [#151](https://github.com/andriihukco/barboss/pull/151), [#152](https://github.com/andriihukco/barboss/pull/152)).** (M, `gameplay-engineer`). Replace `warm()`'s four full renders with `renderer.compileAsync(scene, camera)` (three r181 has it), spread over idle frames; decode the pack and build geometry in a worker or in slices.
    *Done when* no task during load is longer than 200 ms on desktop and 500 ms at ×4, and the scene is ready under 5 s at ×4 on a local network.
    *How it was done.* Before: one task of 2.3 s at ×4 (`Engine.init` building everything and `warm()` linking about 65 shader programs in one go) and 757 ms on desktop. `init` now gives the browser a turn between its phases (`src/scene/breathe.ts`, a message, which a hidden tab does not slow down the way a timer), the room and the street are built in separate slices, and `warm()` asks the driver to compile in parallel (`renderer.compileAsync`), then draws the scene 24 materials at a time, one batch per slice, and each room size in a slice of its own. *Measured* (median of runs, `scripts/perf.mjs`, Apple M1, Metal): **longest task 2318 → 361 to 417 ms at ×4, 757 → 134 to 159 ms on desktop; scene ready 4.4 to 4.7 s at ×4 (limit 5 s), 1.8 to 1.9 s on desktop (was 1.5).** The price: ready is about 0.3 s later on desktop and the first drawing of every material happens before play, so the GPU holds more geometries after loading (524 against 344 in the renderer's own count, 35 textures against 28; about 550 more live buffers): that is the point of `warm()` (nothing is prepared while people walk) and the count does not grow with play, but it is a real memory cost on a phone. Not done: decoding `models.pack` in a worker (it is not one of the long tasks any more: `boot` is about 300 ms at ×4).
30. ~~**Lighter frame loop**~~ **Done (batch 2, #147/#148).** (S, `gameplay-engineer`). Keep one `everyone` array and update it on join and leave; render the TV intro from a picture made once or at 10 Hz.
    *Done when* a 10-second Performance recording in the bar shows no per-frame arrays from `Engine.tick`, and the TV intro adds no draws after its first frame.
    *How it was done.* `Engine.tick` refills six arrays in place (`all`, `riders`, `onGround`, `onFloor`, `seen`, `loose`, through `pick()`) instead of building `everyone` and four filtered copies each frame; `Crowd.update` iterates the map directly. The TV intro scene render runs at 10 Hz instead of every frame: it is cheaper, but it is not "no draws after the first frame" (a picture made once would freeze the singer). Measured on a phone-size viewport at CPU ×4: 80 guests 12.3 ms p50 (was 12.8), 24 guests 7.3 ms (was 8.1), empty bar 4.8 ms (was 4.9), 117 draws at 80 guests (was 120). The recording the item asks for was not made; the allocation was removed by reading the code, not by profiling.
31. ~~**Where the 200 k triangles are**~~ **Done in part (batch 3, #151/#152): triangles halved, draws not under 50 (reason below).** (S, `technical-artist`). List triangles and draws per top-level object in the bar and on the street; merge static furniture that shares a material; set `frustumCulled` correctly where it was turned off.
    *Done when* the table is in this file and the empty bar is under 120 k triangles and 50 draws, or the reason it cannot be is written here.
    *The table.* The empty bar at the first view, desktop (`renderer.info`, one group drawn at a time; before this change 87 draws and 215 k triangles in total):

    | Part | Draws | Triangles |
    |---|---|---|
    | Street houses (one merged mesh, vertex colours) | 1 | 95 k |
    | Bar shell and furniture (merged, `solidMaterial`) | 10 in one group | 40 k |
    | Street, second merged mesh | 1 | 28 k |
    | Back rooms (one merged mesh) | 1 | 16 k |
    | Street windows (glow material) | 1 | 14 k |
    | Second back-room mesh | 1 | 7 k |
    | Doors (four doors of 5 to 6 meshes: they swing, so they are not merged) | 22 | under 1 k |
    | Everything else (about 60 small groups: signs, lamps, bikes, stage and bar props) | about 50 | about 15 k |

    The audit's guess was wrong: static furniture is already merged (`Builder.build`), and `frustumCulled = false` appears only on the held glass, the hand, aim lines and effects, where it belongs. What was costly was that each merged mesh covered the whole street (128 m): the camera could never skip a part of it. `Builder.build` now merges per 24 m patch of ground (the first patch is centred on the bar, so the bar is not cut), and `tests/build.test.ts` checks it. *Measured* (`scripts/perf.mjs`, empty bar): **desktop 215 k → 123 k triangles, 87 → 101 draws; phone view 209 k → 94 k triangles, 54 → 61 draws; 24 guests 438 k → 352 k (desktop), 376 k → 244 k (phone).** The patches cost more draws than they save in the open street (cells of 48 m gave 205 k, so 24 m was kept). **Not met:** the empty bar is still 101 draws, not under 50. About 70 of the draws are small separate meshes and animated parts (doors 22, signs, lamps, the bikes, bar props), and merging those means redoing how doors and signs move. With the CPU at 3 ms per frame on desktop and 5 ms on the throttled phone, the draw count is not what limits the frame, so it was left.
32. ~~**A performance check in CI**~~ **Done (batch 3, #151/#152), with one limit: the runtime half cannot run in GitHub's CI.** (M, `qa-engineer`). A Playwright script like the one used here: build, load, read draws, triangles, longest task and CPU per frame at 0 and 24 guests, fail when one gets more than 20 % worse than the stored numbers. Add bundle size to it (fail above 550 kB gzip of JS on the first screen).
    *Done when* a pull request that adds a 1 MB dependency or doubles the draws fails CI.
    *How it was done.* Two checks. (1) **In GitHub's CI:** `npm run check:size` (`scripts/bundle-size.mjs`) fails above 550 kB gzip of first-screen JavaScript (now 478 kB; the Admin panel is lazy and not counted). A new 1 MB dependency (about 300 kB gzip) fails it. (2) **On the developer's computer, in `scripts/ship.sh preview`:** `scripts/perf-check.sh` builds for staging, runs `scripts/perf.mjs` on a phone-sized screen at CPU ×4 and on a desktop one with 0 and 24 guests, and fails when draws, triangles or the first-screen JS are more than 20 % above `scripts/perf.json`, or the longest load task is 20 % and 100 ms above (CPU per frame: 50 % and 2 ms, because it is the noisiest number; three runs of the unchanged code ranged from 7.3 to 10.9 ms for 24 guests at ×4). Tested: halving the stored draws and JS makes it fail with the three lines that matter; the unchanged code passes. `scripts/perf-check.sh --update` stores new numbers after a change meant to move them. **The limit:** the runtime check needs the licensed `models.pack`, which is not in the public repository, so GitHub's CI cannot run it. A pull request that doubles the draws is caught when its author runs `ship.sh preview`, not by GitHub: the same arrangement as the rest of the release checks (GitHub's protection rules are not enabled yet). Playwright is a dev dependency; its browser is installed with `npx playwright install chromium`.
33. ~~**Tests for what can be cheated**~~ **Done (batch 1, #143/#144; `tests/trust.test.ts`).** (M, `qa-engineer`). The refusals from items 21 to 25, `Matches` (time running out, leaving mid-game, a link opened by the host's own second tab), and `Halls` holding nothing after everyone leaves.
    *Done when* each of those has a test in `tests/` and `npm run test:ci` passes.
