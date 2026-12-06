# UX for games

## Layout and controls
- Primary control: bottom third, right-handed by default, 44 px minimum (`TOUCH` in `src/ui/tokens.ts`), 8 px minimum gap. Destructive or costly actions are never next to the primary one.
- Dragging and holding need a visible start (handle, ring) and a visible limit. Show the result of a drag while it happens, not after release.
- Every full-screen game has: a way out (always same place, top corner), a pause or leave confirmation only when progress would be lost, and a restart in one tap on the end screen.
- Keyboard and gamepad-less desktop: every action has a key, shown on the control (`Пробіл`, `E`). Focus ring always visible. Esc leaves.
- Do not hide essentials in menus. Settings (sound, motion) are reachable from the games machine and the HUD menu.

## Onboarding
- First run of a minigame: one hint at a time, tied to what is on screen, dismissed by doing the action. Never a wall of rules, never a modal tutorial.
- Show the hint again only if the player stalls for about 8 seconds.
- The hint text lives with the component and is the same text the empty/idle state shows.

## Progress and goal
- Progress is a bar, a count, or a visible change in the scene. Pick one. Show it where the eyes already are.
- Score and timers use tabular numbers and do not jump layout.
- Result screen: outcome in one word, the number that matters, one primary button (Ще раз), one secondary (Вийти). Rewards show amount and where it went.

## Waiting and errors
- Loading: skeleton or the control itself in a busy state with the label kept. Spinner only for over 400 ms. Never block the 3D scene.
- Network loss: keep local play, show a small status chip, retry on its own, offer a manual retry after 10 seconds.
- Disabled controls say why (hint or label), or are hidden if the reason is obvious.

## Multiplayer
- Show whose turn it is and what the opponent did, by animation first.
- The computer opponent has a visible name and a difficulty; its thinking time is short (under 1.2 s) and varies a little.
- Anything that moves money, rating or items is confirmed by the server; the client shows "pending" and then the real result, and rolls back cleanly.

## Accessibility (minimum)
- Contrast 4.5:1 for text over the brightest scene (glass tokens in `tokens.ts`).
- Touch targets 44 px; no timing under 3 s that cannot be extended or paused, except the game's own clock.
- Every control has an accessible name in Ukrainian. State is exposed (`aria-pressed`, `aria-busy`, `aria-disabled`).
- Live results use `role="status"` (polite); errors `role="alert"`.
- `prefers-reduced-motion`: no shake, no parallax, no looping decoration; keep fades under 150 ms.
- Colour is never the only carrier: add icon, shape or text.
