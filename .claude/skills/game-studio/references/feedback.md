# Feedback: motion, sound, haptics

## Timing
| Kind | Budget |
|---|---|
| Press acknowledgement | under 100 ms, aim 50 |
| Small transition (hover, toggle) | 100 to 150 ms |
| Panel in/out | 180 to 240 ms, ease-out in, ease-in out |
| Result flourish | under 600 ms; skippable by the next input |
| Never | animation that blocks input |

Animate `transform` and `opacity` only. No layout animation in the HUD.

## Visual vocabulary (one meaning each)
- Press: scale 0.96 and a brighter fill.
- Success: brief gold (`color.gold`) highlight on the thing, plus the number change.
- Fail: short horizontal nudge (4 px, 2 cycles, 160 ms) and cherry (`color.cherry`) outline. Under reduced motion: outline only.
- Disabled: 45% opacity plus the reason.
- Progress changes: ease the number or bar, do not jump.

## Sound
All sound goes through `src/ui/sound.ts` (synthesised with Web Audio, nothing to license). Never create a second `AudioContext`, never play a file for a UI blip.

Rules:
1. **Unlock on the first tap**; before it, stay silent without error.
2. **One master volume and a mute** control every sound, music and effects separately. (Gap today: `sound.ts` has `setMusic` and `setDeaf` but no master volume or saved setting. Add before shipping new audio.)
3. **Small vocabulary, reused across games**: tap (short tick, 60 ms), confirm (rising two notes), success (rising three notes, major), fail (single low soft note, never a buzzer), error (two soft low notes), reward (existing `ding`), notification (existing `doorbell`).
4. **Loudness**: UI sounds peak well below music; nothing above the current `ding` level (gain about 0.1). No sound longer than 1.2 s except music and results.
5. **Repetition**: repeated actions (scrubbing, dice rolling) vary pitch by up to 8% and are rate-limited so they never stack. Sustained actions use one looped, faded sound, not many hits.
6. **Spatial sound** for things in the 3D hall uses `hear` and the panner; screen UI is non-spatial.
7. **Ducking**: music lowers while a game sound matters (`pauseMusic`).
8. **Every sound has a visual twin** (deaf, muted, phone on silent).
9. Do not use sound alone for important information; do not play sound on hover.

## Haptics
- `navigator.vibrate` where supported, feature-detected, off when the player turned sound/vibration off, never more than 40 ms for taps, 80 ms for results, none for repeated actions. Treat as a bonus; nothing depends on it. (Gap today: none implemented.)

## Feedback table (copy into the brief)
For each action: moment, visual, sound (name from the vocabulary), haptic, text. See SKILL.md section 3.
