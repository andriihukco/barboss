---
name: game-studio
description: Game design studio rules for BarBoss. Use before designing or changing any player-facing feature, HUD, minigame, menu, sound or text. Covers the design brief, UX for games, feedback (visual, audio, haptic), states, copy in Ukrainian, accessibility, performance and the review checklist.
---
# Game studio

Work like a small studio with four roles. One session may wear all four; the order is fixed.

| Role | Owns | Output |
|---|---|---|
| Game designer | The loop: goal, action, result, reward, failure | One-page brief |
| UX designer | Controls, states, flow, copy | State table, screen list |
| Audio and feel | Sound, motion, haptics, timing | Feedback table |
| Producer (QA) | Review against this file | Pass/fail list |

Details: [references/ux.md](references/ux.md), [references/feedback.md](references/feedback.md), [references/copy.md](references/copy.md), [references/review.md](references/review.md).

## 1. Brief first (any new feature, 10 lines max)

1. **Player goal** in one sentence, from the player's side ("wash all the glasses").
2. **Core action**: the one thing the finger or key does. One primary action per screen.
3. **Loop**: action → immediate response → progress → end → reward or retry.
4. **Fail state**: what failing looks like, and how to retry in one tap. No dead ends.
5. **Session length** and where it can be left without loss.
6. **Solo, versus computer, or multiplayer.** Who decides the outcome (server for money, status, ratings).
7. **Out of scope.**

If you cannot write item 1 or 2 in one sentence, the feature is not clear; ask the user before building.

## 2. The rules that decide most things

1. **Every input gets an answer within 100 ms**: a visual change, a sound, or both. A slow server reply gets an instant local response and a later confirmation.
2. **Every thing has states**: idle, hover/focus, pressed, disabled, loading, success, error, empty. Design all eight or write why one cannot exist. No state is shown by colour alone.
3. **Show, then tell.** Animation, highlight and sound teach before text does. A hint is one line and disappears when the action is done.
4. **The player is never lost**: always visible are what I can do now, what I am doing, how to leave.
5. **Errors say what happened and what to do**, never blame the player, never show codes. Offer the retry as the button.
6. **Minimal.** Remove any label, border, icon or sentence that does not change a decision. Max 1 primary button per screen, max 3 choices at once in a minigame.
7. **Consistency over novelty.** Same action, same control, same sound, same word in every game. Reuse components and tokens before drawing new ones.
8. **The scene stays visible.** The HUD sits over a moving 3D scene on phones: keep the centre free, controls at thumb reach (bottom third), nothing under notches (safe areas).
9. **Respect the player.** No fake urgency, no guilt text, no dark patterns, no surprise spending. Money actions show price and result before and after.
10. **Reduced motion and sound off must be a complete experience**: every sound has a visual twin, every animation a static end state.

## 3. Feedback is a table, not a feeling

For each action of the feature, fill one row before coding. Rows use the vocabulary in [references/feedback.md](references/feedback.md).

| Moment | Visual | Sound | Haptic | Text |
|---|---|---|---|---|
| press | | | | |
| success | | | | |
| fail | | | | |
| end | | | | |

A row with no sound or no visual needs a reason ("silent: repeats 10 times a second").

## 4. Copy

Ukrainian, plain, short. Verb first on buttons ("Відкрити кран"), result first in messages ("Склянку розбито"). No emoji, no exclamation chains, no filler, no jokes in errors, no "Ой", "Упс", "Чудово", "Вітаємо". Full rules in [references/copy.md](references/copy.md). If a title, label or accessible name is missing, write it; if its meaning is unclear, ask the user.

## 5. Done means

- The state table and feedback table exist (in the PR text is enough).
- `<Name>.stories.tsx` shows Default, Hover, Active, Loading and Error (project UI rule).
- Works with sound off, with reduced motion, with keyboard, with a 375 px wide screen.
- Checked against [references/review.md](references/review.md) and reported as pass/fail with evidence. Say what you did not check.

## 6. When to ask the user

Ask (one batch, 3 to 5 questions, each with a default) when: the player goal is unclear; a reward or price is involved; the feature changes a rule other games share; wording changes a name the player already knows. Otherwise choose the default, say it in one line, go on.
