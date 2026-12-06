# Review checklist (producer)

Report each line as pass, fail or not checked, with evidence (file:line, screenshot, command). A fail names the fix.

## Loop
- [ ] Player goal and core action fit one sentence each.
- [ ] Fail state exists and retry is one tap.
- [ ] Leaving is possible at any time, progress rules are clear.

## States (per component)
- [ ] Idle, hover/focus, pressed, disabled, loading, success, error, empty: shown or reason given.
- [ ] Stories: Default, Hover, Active, Loading, Error (`npm run check:stories`).
- [ ] State not carried by colour alone.

## Feedback
- [ ] Every action answers within 100 ms.
- [ ] Feedback table filled; sounds come from `sound.ts` vocabulary; no new `AudioContext`.
- [ ] Every sound has a visual twin; sound off still playable.
- [ ] Repeated sounds vary and are rate-limited.
- [ ] Reduced-motion variant exists (`@media (prefers-reduced-motion: reduce)`).

## UI
- [ ] Values come from `src/ui/tokens.ts`; no loose colours, spacing, z-index.
- [ ] Touch targets 44 px; thumb reach; safe areas; 375 px wide works.
- [ ] Keyboard: every action reachable, focus visible, Esc leaves.
- [ ] Accessible names, `aria-pressed`/`aria-busy`/`role=status|alert` where state changes.
- [ ] Nothing extra: remove one element that does not change a decision.

## Copy
- [ ] Ukrainian, short, form per `copy.md`; no emoji or filler; no missing titles.

## Trust and performance
- [ ] Money, items, ratings decided on the server; client shows pending then result.
- [ ] No per-frame allocation; geometry and materials shared and disposed; 30 FPS with 24 people on a phone.
- [ ] Works if the connection drops mid-game.

## Report
Table: area, result, evidence. Then "Ready" or the list that blocks it. One question for the user if a decision is needed.
