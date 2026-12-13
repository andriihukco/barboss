# Game contract

What every game of the launcher does the same way, and where a game still differs. Written after the audit of `origin/staging` on 2026-12-13; each row was read from the code, not from memory. Player-facing text is Ukrainian; this file is English.

## The contract

| Part | Rule | Where |
|---|---|---|
| Frame | Every game is a `GameScreen`: exit key top left, title or score in the middle, tools top right (help, voice), seats under the bar, table in the body, result in `GameEnd` | `src/ui/GameScreen.tsx` |
| Help | A `?` key opens «Як грати»: aim, controls, how it is won, tips. Text for each game lives in one place | `src/game/howto.ts`, `src/ui/GameHelp.tsx` |
| Pause | Solo real-time machines stand still while help is open. A game against people never pauses | `onPause` of `GameScreen` |
| Leaving | A way out that costs the game (match or company table in play) asks «Вийти з гри?» first. The safe answer has the focus | `leaveNote` of `GameScreen` |
| Focus | A game screen and its dialogs keep Tab inside, put the focus in on open, give it back on close. Escape closes the top layer first | `src/ui/useDialog.ts` |
| Settings | One component, one schema (`Setting`), one clamp (`pickSettings`). Arrows move the choice, a key resets to defaults, guests see a read-only list | `src/ui/GameSettings.tsx`, `src/game/games.ts` |
| Invite | One link component: copy, share, result line, loading, error with retry, slots. A bad link says why | `src/ui/InviteLink.tsx`, `server/matches.ts` |
| Two on one device | No prize, no record, no server. Only for games with nothing hidden | `src/game/hotseat.ts`, `src/ui/Local.tsx` |
| Prizes | Off for every game of the launcher: `prizes_on()` in migration 061 is `false`. Wins and records still count | `server/migrations/061_game_prizes_off.sql` |
| Motion | Result animation and help have a reduced-motion form | `src/ui/games.css` |

## Matrix

`yes` means built and read in code; `no` means the game lacks it; `n/a` says it does not apply.

| Family | Games | Players | Help | Pause on help | Leave asks | Settings | Invite | Records |
|---|---|---|---|---|---|---|---|---|
| Machines | pinball, catch, snake | 1, or 2 taking turns on one device | yes | yes | no (a run lost is only a score) | players, sound (device only) | n/a | yes, one player only |
| Puzzles | daily, sudoku, mines, merge, nono, fifteen, anagram, sprint | 1 | yes | no (see gaps) | no | per puzzle, before the start | n/a | yes |
| Table games | ttt, four, chess, checkers, reversi, gomoku, kalah, hex | 2 online (hall call, hall seek or link), 2 on one device, or computer | yes | no (people) | yes, online only | boards: variant, size, clock; ttt and four: none | `InviteLink` with slots | wins |
| Sea battle | sea | 2 online or computer. Not on one device: fleets are hidden | yes | no | yes, online only | fire again, clock | same | wins |
| Real-time tables | pool, hockey | 2 online or computer. Pool has practice. Not on one device | yes | no | yes, online only | none | same | wins |
| Dice | dice | 2 online, or against the bar (a stake, not a prize) | online: yes. Against the bar: no | no | yes, online only | clock | same | wins |
| Company | durak, words, phone, codes, quiz, cities, spy, hang, who, jest, bluff, shed | 2 to 10 online (see `PARTY` for each) | yes | no (people) | yes, while in play | host chooses in the lobby, everyone sees it | `InviteLink` in the lobby, hall tables | no |

Controls are not the same everywhere and cannot be: they are written per game in `howto.ts`. The exit key, the help key and the result screen are the same everywhere.

## Known gaps (not done)

1. **Timed puzzles do not pause.** Anagrams and the maths sprint run on the server clock; opening help does not stop it.
2. **Dice against the bar has no help key.** `Dice` in `Games.tsx` is a `GameScreen` without `game`.
3. **A dropped connection ends the match.** `match.lost()` sets «Зв'язок зник»; there is no rejoin. Company tables go on without the player.
4. **No ready state for a two-player match.** The waiting screen shows slots, not who is ready. Company tables have a lobby.
5. **Duels** (rock-paper-scissors, arm wrestling, quick draw) have no link flow and were not changed.
6. **Controls text for puzzles and company games is generic.** It was not checked against each game's input code.
7. **Contrast and 44 px targets were not measured.** Several buttons use `!px-2` or `!px-3`.
8. **Not audited:** Maze, Raid, Karaoke, Piano, Dishwash (not launcher games).
9. **Server-synced two-player puzzle races** (same seed, compare) were left out on purpose: they need a new message type and a migration.

## Manual QA before going live

Run each on a phone-sized screen (375 px wide) and on a desktop. «Staging» is https://barboss-staging.up.railway.app.

**Help and leaving**
- [ ] Open any game: the `?` key is there, 44 px, and opens «Як грати» with aim, controls, win, tips.
- [ ] Pinball, catch, snake: open help mid-run; the ball, basket or snake stops; «Продовжити» resumes it.
- [ ] Online ttt: Escape and the exit key during a game ask «Вийти з гри?». «Залишитися» has the focus. «Вийти» ends it and the other player wins.
- [ ] Company table in play: the same question; after «Вийти» the table goes on without you.
- [ ] Computer game and solo run: the exit key leaves at once.
- [ ] Tab never leaves a dialog; Shift+Tab wraps; after closing, the focus is on the key that opened it.

**Settings**
- [ ] Chess lobby: arrows change a choice, Tab goes to the next group, «Типові налаштування» appears after a change and puts it back.
- [ ] Company lobby: the host changes a setting, a second player sees it, and cannot change it.
- [ ] Machine: «Звук гри: Немає» silences the cabinet's clacks and survives a reload.

**Invite**
- [ ] Table link: shows «Створюємо посилання…», then the link, «Гравців 1 з 2», copy says «Посилання скопійовано». Where copying is blocked it says to copy by hand.
- [ ] A second account opens the link: both start. A third opens the same link: «Запрошення вже не діє».
- [ ] The author opens their own link: «Це ваше посилання». Open a link while in another game: «Ви вже в іншій грі».
- [ ] Friend sheet «Запросити друга»: link, Telegram, count of friends who came.

**Two on one device**
- [ ] ttt, four and a board game: «З ким грати?», then «Удвох на одному пристрої»; turns alternate, the board turns to the player who has the move, the end screen names the winner or a draw.
- [ ] Sea battle, pool, hockey: the choice is not offered.
- [ ] A machine set to «2 по черзі»: player 1 plays, «Передайте пристрій», player 2 plays, the winner or «Нічия» is shown, no record is added to the board.

**Prizes**
- [ ] No game shows «Приз» or an amount. A won match, a record and a solved puzzle pay nothing but still count on the boards. Serving, dishes, karaoke, piano and the raid still pay.

**Screens**
- [ ] Help, leave and the result never clip on 375 px, on a short landscape phone, or on an ultrawide screen; they scroll inside themselves.
- [ ] With reduced motion on, the result appears without the delayed animation.
