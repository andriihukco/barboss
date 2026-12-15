# Brief: city-ride (вільна їзда містом)

Status: draft for approval. Written by `game-designer`, facts checked against code on `feat/city-ride`.

## Goal and loop

A player on a bicycle (snowmobile when `THEME.christmas`) rides to the end of the bar street, breaks the barrier and rides solo through a block-style 3D city from OpenStreetMap for the profile city (default: central Kyiv). No money, aura, tasks, rewards or other players.

Loop: mount, ride to the barrier, barrier breaks, city loads, ride within 2 km of the centre, exit by button or Escape, back at the barrier on foot. Interruptible at any moment with no loss.

Server decides the city (from `profile.city`, via `cityUk`; empty or unlisted gives Kyiv silently). Vehicle ownership stays server-managed.

## Verified facts

- `RIDE_Z = 5.7` (`src/game/layout.ts:312`); `Engine.ts` calls `getOff()` there today and `barrier.touch()` in `bump()`.
- `Barrier` is only a ripple shader (`LIFE = 1.7 s`); no transition logic exists.
- `RIDE = 6.5 m/s` for both vehicles (`src/scene/constants.ts`). `Stick.tsx` is reusable unchanged.
- Escape is not bound in `src/scene/input.ts`; it must be handled in the Engine while in the city.
- `Engine.veil` (fade to black) is reusable.
- `src/ui/sound.ts` has the `fx` channel but no `confirm`, `fail`, `tap` or `notification` sounds; they must be added there.

## Flow

1. Mount ("Поїхати на велосипеді" / "Поїхати на снігоході", existing).
2. Ride to the wall. Reaching `RIDE_Z`: ripple, confirm sound, vibrate(40), veil fades in.
3. Veil black within 300 ms; tile request fires at once; a skeleton grid shows within 100 ms. City appears in under 2 s, veil cross-fades out. After 5 s without tiles: error and retry, never a dead black screen.
4. Ride freely; the 3x3 tile grid (200 m) follows the rider.
5. At the 2 km edge: ripple, recoil 1 m (400 ms), chip "Межа міста" for 1.5 s.
6. "Вийти з міста" (bottom-right) or Escape: 300 ms veil, back on the street at the barrier, dismounted.
7. "© OpenStreetMap contributors" always visible, bottom-left, links to https://www.openstreetmap.org/copyright.

## States

| State | Sees | Hears | Haptic |
|---|---|---|---|
| Riding in the bar street | street, Stick, hint chip | existing ambience | none |
| Approaching barrier (< 3 m) | faint shimmer | silent (too frequent) | none |
| Barrier break | ripple 1.7 s, veil in from 0.5 s | confirm: two rising notes, 200 ms | vibrate(40) |
| Loading city | black veil, skeleton grid, "Завантажуємо місто…" | silent | none |
| Riding | city blocks, Stick, exit button, attribution | soft wind hum, gain by speed | none |
| Tile loading | hatched placeholder cell | silent | none |
| Tile failed | cherry-tinted cell, no-network icon, chip | one low soft note | none |
| 2 km edge | ripple, recoil, chip | two falling notes, 200 ms | vibrate(40) |
| Exit | button 0.96 on press, 300 ms veil | short tick | none |
| Reconnect inside | chip from top, fades after 2 s | two-tone notification | none |

Every sound has a visual twin. Reduced motion: fades are instant and the ripple is opacity-only. With sound off the chips carry the message.

## Controls

- Keyboard: W/S/A/D and arrows as in the bar; Escape exits.
- Touch (main device): `Stick` bottom-left; "Вийти з міста" bottom-right, 44 px (`TOUCH`), same corner for the whole session; attribution chip above the stick, never overlapping controls.
- All colours, glass and layers from `src/ui/tokens.ts`.

## Bicycle and snowmobile

Same speed. Difference is visual and tonal: summer palette (cream, cream2, leaf) against winter (cream2 with a white overlay); hum 220-440 Hz on a bicycle, 110-220 Hz on a snowmobile.

## Copy (Ukrainian)

| Moment | Text |
|---|---|
| Exit button | Вийти з міста |
| Loading | Завантажуємо місто… |
| Load timeout | Не вдалося завантажити місто. Спробувати ще раз |
| Tile failed | Немає зв'язку. Повторити |
| Boundary | Межа міста |
| Reconnect | З'єднання відновлено |
| Attribution | © OpenStreetMap contributors |
| Accessible name | Вільна їзда — {місто} |

## Open questions (defaults proposed)

1. Load timeout with a retry button after 5 s? Default: yes.
2. Show the city name in a centred chip for 2 s on entry? Default: yes.
3. Vehicle while the player is in the city: stays at the barrier as taken (`by: 'me'`)? Default: yes.

## Acceptance checklist

- [ ] Riding to `RIDE_Z` starts the city transition, not `getOff()`.
- [ ] Confirm sound within 100 ms of contact; sound off suppresses it.
- [ ] Veil within 100 ms; skeleton during load; city appears before the veil lifts.
- [ ] Exit button bottom-right, at least 44 px, from the first frame; Escape does the same.
- [ ] Attribution visible at all times, linked.
- [ ] Tile failure shows the cherry cell and the chip; retry works.
- [ ] The 2 km boundary holds; chip for 1.5 s.
- [ ] Reduced motion and sound off behave as specified.
- [ ] Snowmobile uses the winter palette and lower hum.
- [ ] Empty or unlisted city loads Kyiv with no error.
- [ ] No money, aura, tasks, rewards or other avatars inside.
- [ ] `npm run check:stories` passes with Default, Loading, TileFailed, Boundary, Exit.

## Update 2026-12-15: speed, navigator, way in (approved by the owner)

- **Player goal**: ride fast through real Kyiv and find the way to a place picked on the map. Core action: hold the gas; the one extra button is «Розгін».
- **Way in**: white flash, clouds with «Київ», the camera comes down behind the rider in 3 s once the tiles are there (3 s at most). «Пропустити» or any key skips it. Reduced motion: a cut.
- **Controls**: exit moved to the top right (the thumb's corner belongs to «Розгін»); M or a press on the round map opens the city map; Shift is «Розгін».
- **Rules**: speeds in `src/game/cityDrive.ts`; button x1.4 for 4 s, then 8 s; nitro x2.5; flight x1.7; all together up to 220 km/h; the same boost again adds time, up to double. The rider slows to 32 km/h where the next tile is not loaded yet.
- **Out of scope**: street names, a city wider than 2 km, other players.

| Moment | Visual | Sound | Haptic | Text |
|---|---|---|---|---|
| «Розгін» held | amber fire, ring runs out | rising rush | 20 ms | none |
| emptied | grey, seconds | falling rush | none | seconds |
| nitro | blue fire and trail, wider view, chip | deep rush | 40 ms | Нітро, seconds |
| crash | jolt, speedometer falls | thud | 30-70 ms | none |
| place set | line, pin, beam in the street | none: the map answers at once | none | До точки 680 м |
| arrived | line and beam go | three rising notes | none | Приїхали до точки |
| map failed | text on the round map | none | none | Карти немає. Повторити |

## Update 2026-12-15: coins, height of the flight, nitro on nitro (asked for by the owner)

- **Player goal**: a reason to pick a line through the street. Nine coins a row: right lane, middle, across, or an arch 10-18 m up for those who fly. Placed by rule from the map, the same for everyone; a taken one is back in a minute.
- **Not money**: coins are the score of one ride, with a record kept on the device. Hryvnias are given only by the server, and the city has no server check yet.
- **Height**: while «Політ» works, hold up or down (R and F), 16 m/s, 1 to 90 m. Until the first press the flight keeps over the roofs by itself.
- **Nitro**: 10 s; a second bottle while it burns is x2 (limit 300 km/h), a third x3 (380 km/h). Every second spot is nitro.

| Moment | Visual | Sound | Haptic | Text |
|---|---|---|---|---|
| coin | jumps up and shrinks, the number jumps | a note, higher in a row | none: too many | number |
| record passed | gold text | none | none | Новий рекорд монет |
| nitro x2, x3 | longer fire, the dial grows | deeper rush | 70, 90 ms | Нітро ×2 |
| height | the rider rises, metres between the buttons | none: the wind is there | none | 34 м |

## Update 2026-12-15: traffic, walking, getting on and off (asked for by the owner)

- **Player goal**: a living street, and a choice of what to ride. One button (E) says what it does: get on what stands beside you, or get off. At speed it brakes first; in the air it is not there.
- **Traffic**: 24 cars round the rider (14 on weak devices), on streets 5 m and wider, in the right lane. They brake for the car ahead, for the player and for a car left in the way. Only in this browser: friends do not see the same cars.
- **Parked cars stay parked** until somebody takes one: car 170 km/h, taxi 150, van 120. The city remembers for one visit what was taken and the last ten things left behind.
- **Vehicles on the pavement**: the four of the season, as at the bar's stops (`kindOf`), nose to the road. The vehicle shared at the bar is not lost: the player comes back to the bar on it.
- **Out of scope**: traffic lights, cars that hurt the player, taking a car that drives, passengers.

| Moment | Visual | Sound | Haptic | Text |
|---|---|---|---|---|
| something stands near | button | none | none | Сісти в авто |
| got on / off | the figure is on it / beside it | soft door | 25 ms | Вийти з авто |
| ran into a car | jolt, the car stops for 2.5 s | thud | 30-70 ms | none |
