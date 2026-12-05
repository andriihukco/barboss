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
