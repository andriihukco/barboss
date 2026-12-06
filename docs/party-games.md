# Party games: lobby, Дурак, Поясни слово, Зіпсований телефон

Approved by the user on 6 December 2026: own rules and names, built from scratch, the server decides everything.

## Brief

1. **Player goal.** Gather 2 to 10 people from the hall or by link at one arcade table and play a short game together.
2. **Core action.** Lobby: «Почати» (host only). Дурак: tap a card. Поясни слово: type a word. Зіпсований телефон: draw or type, then «Готово».
3. **Loop.** Open the table, people join, the host starts, the game runs on server clocks, the result screen offers «Ще раз» to the same table.
4. **Fail state.** Losing Дурак or a round shows the result and «Ще раз» in one tap. A player who leaves is removed and the game goes on while enough are left; otherwise it ends without a prize.
5. **Session length.** Дурак 5 to 10 min, Поясни слово about 10 min (60 s turns), Зіпсований телефон 4 to 8 min. Leaving is always one tap; nothing is saved halfway.
6. **Multiplayer.** `server/party.ts` holds every table; game rules are pure functions in `src/game/`. Prizes come from SQL (`match_won`), never from the browser.
7. **Out of scope.** Playing against the computer, betting money, saving drawings, voice-only guessing, more than one table per player.

| Game | Players | Teams | Prize |
|---|---|---|---|
| Дурак (classic, with throwing in, 36 cards) | 2 to 6 | no | The first player to empty their hand: `durak_win` |
| Поясни слово | 4 to 10 | 2, host can reshuffle, players can switch | Every player on the winning team: `words_win` |
| Зіпсований телефон | 3 to 10 | no | None: nobody wins, it is for laughs |

## States

| Thing | Idle | Hover/focus | Pressed | Disabled | Loading | Success | Error | Empty |
|---|---|---|---|---|---|---|---|---|
| Table list | open tables with seats | ring | scale | full table: «Місць немає» | «Шукаю столи» | joined: lobby | «Немає зв’язку», retry | «Ще ніхто не збирає. Створіть стіл» |
| Lobby | seats, teams | ring | scale | «Почати» until enough players: shows how many more | «Запускаю» | game starts | host left: lobby closes with a note | only you: link to invite |
| Card (Дурак) | in hand | lifted | scale | not playable: dimmed + no lift | sent, waits for server | lands on table | refused: nudge back | no cards: «Ви вийшли з гри» |
| Guess field | text field | ring | — | not your team's turn: says whose turn | sent | «Вгадано», +1 | wrong guess shown struck through | — |
| Canvas | blank | — | stroke | waiting for others | sending | «Готово» shown | send failed: retry | nothing drawn is allowed |

## Feedback

| Moment | Visual | Sound | Haptic | Text |
|---|---|---|---|---|
| someone joins | seat fills | `knock` | — | name on the seat |
| game starts | panel fades to the board | `doorbell` | 40 ms | — |
| card played / beaten | card slides to table | `clack` | — | — |
| take cards | table cards slide to the taker | `clack` low | — | «Бере: ім’я» |
| word guessed | gold flash on score | `ding` | 40 ms | «Вгадано» |
| turn time ends | clock turns cherry, text | `knock` | — | «Час вийшов» |
| game ends | result panel | `ding` if you won | 80 ms | result first: «Ви виграли», «Дурень: ім’я» |

Every sound has its text or movement twin above; under reduced motion cards and panels appear without sliding.
