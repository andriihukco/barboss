# Game mechanics

The current state of the game, taken from the code. Numbers live in `src/game/` (client rules, shown to the player) and `server/migrations/` (the rules that actually decide). When they differ, the SQL wins.

## The world

- **The bar hall** runs along one axis. A hall holds up to **24 players** (`HALL_SIZE`). The room grows by one 7 m section when 10, 15 and 20 people are inside, and shrinks again well below that. When a hall is full a new hall opens. Everyone sees only their own hall.
- **Outside the bar:** a street (traffic, bikes, a stray cat, a vending machine, a cash machine), a park with a cat that can be petted, a zoo shop, a pharmacy, a games room, an office, a studio and backrooms.
- **A customizable interior** with three floors (ground, upper, basement) and furniture slots. Admins choose wallpaper (plain, stripe, diamond, panel) and floor (flagstone, oak, checker) per floor.
- **Real Kyiv time:** the bar never pauses or speeds up. The sun and daylight follow the real position of the sun over Kyiv.
- **Staff room** behind a door with a code (`ADMIN_PIN`) for admins.

## Your character

- **Look:** gender, body, hair, beard, hat, glasses, colours, pet. Basic items are free; others are bought with game money and some need enough aura.
- **Nickname:** 4 to 25 characters, unique, Latin or Cyrillic, checked for rude or reserved words on client and server. A random one (adjective + noun, for example «ВеселийБорщ») is offered.
- **Profile:** bio, hobbies and social links (only safe URLs). Other players can open your player card.
- **Account:** play anonymously, or attach an e-mail to return to the same hero from any device.
- **Actions:** walk, sit on bar stools and chairs, hold a drink, smoke, emotes (9 body gestures, no facial expressions: the rig has no face bones).

## Money

- Start wallet: **500 ₴** of play money. Every change is written to a ledger by a database trigger.
- **The bar has its own till** (starts at 3 000 ₴). Guests fill it, staff pay is taken from it, and a bar with an empty till pays half.
- **Cash machine:** tops up 200, 500 or 1 000 ₴. Free play money, offered only in dev and staging while no payment service is connected.
- The server decides every price and payout; the browser only names the item.

### Earning

| Activity | Pay |
|---|---|
| Serve a perfect cocktail | 110 ₴ |
| Serve an almost-right cocktail | 45 ₴ |
| Wash dishes (up to 4 glasses per claim, pay scales with count) | 40 ₴ |
| Win tic-tac-toe | 30 ₴ |
| Win four-in-a-row | 40 ₴ |
| Win pool | 60 ₴ |
| Win air hockey | 45 ₴ |
| Win a duel | 35 ₴ |
| Reach the goal in an arcade game | 35 ₴ |
| Sing karaoke | 70 ₴ |

## Working behind the bar

- **Cocktails:** pick base, mixer and garnish for the ordered drink. All three right = perfect, two right = OK, otherwise nothing.
- The bar owns **24 glasses**. Every drink leaves a dirty glass; washing is a mini-game (rinse, soap, scrub, dry). With no clean glasses nobody can be served.

| Cocktail | Price | Base | Mixer | Garnish | Glass |
|---|---|---|---|---|---|
| Три вишні | 95 ₴ | Вишнівка | Ігристе | Вишня | coupe |
| Київський мул | 85 ₴ | Горілка | Імбирний ель | Лайм | highball |
| Карпатський вечір | 80 ₴ | Медовуха | Узвар | М’ята | rocks |
| Козацька вдача | 75 ₴ | Хріновуха | Березовий сік | Стручок перцю | rocks |
| Одеський бриз | 90 ₴ | Горілка | Ігристе | М’ята | coupe |
| Львівський дощ | 85 ₴ | Вишнівка | Узвар | Лайм | highball |

Bases: Горілка, Вишнівка, Медовуха, Хріновуха. Mixers: Узвар, Імбирний ель, Ігристе, Березовий сік. Garnishes: Вишня, Лайм, М’ята, Стручок перцю.

## Needs and health

- Five needs from 0 to 100: **thirst, energy, fun, social, health**. The first four fall over time (per second: thirst 0.16, fun 0.13, social 0.11, energy 0.08). Health does not decay. Mood is their average.
- **Two organs:** lungs (cigarettes hurt them) and liver (cocktails hurt it). Both recover slowly by resting, about an hour from wrecked. Overall health counts the weaker organ twice. Medicine heals the weaker organ first. When a life ends (`src/scene/death.ts`) a summary of it is shown (`src/game/stats.ts`, kept on the device).
- Organ state is kept in the browser (`localStorage`) today; moving it to the database is ROADMAP item 12.

### Shops

| Place | Sells |
|---|---|
| **Vending machine (street)** | Cigarettes (20 for 120 ₴, 10 for 65 ₴), garlic croutons 45, to-go coffee 40, Red Bull 65, Zhyvchyk 35, kvas 35, soda 25, sausage roll 50, instant noodles 30, seeds 30, corn puffs 35, curd bar 30, chocolate 40. Cigarettes, croutons and coffee go in the pocket; the rest is consumed on the spot. Money goes to the bar's till. |
| **Pharmacy** | Charcoal 25 (+20 health), sorbent 55 (+45), salts 50 (+25 health, +30 thirst), vitamin C 35 (+10 health, +20 energy) |
| **Bar tap** | Free water, thirst -30 |
| **Zoo shop** | Pet food: small bag 30 ₴ (3 portions), big bag 100 ₴ (12 portions) |
| **Wardrobe / editor** | Clothes and pets for play money; some need aura |

## Games

**Against another player** (the server keeps the board and decides the winner):

| Game | Rules |
|---|---|
| Tic-tac-toe | Three in a row, 30 s per move. Can also be played against an NPC that plays well but not perfectly |
| Four in a row | 7 x 6 board, 30 s per move |
| Pool | Eight-ball. Deterministic physics: the server sends only the shot and every client replays the same rolling balls. 60 s per shot |
| Air hockey | Server simulation at 60 Hz, first to 7 goals |
| Duel | A challenge between two players: rock-paper-scissors, arm wrestling or a quick-reaction test (`DuelGame` in `src/net/hall.ts`) |

**Solo, for the leaderboard** (the server caps the maximum score per second to stop cheating):

| Game | Prize goal |
|---|---|
| Pinball | 30 000 points |
| Вишнепад (catcher) | 20 |
| Змійка (snake) | 12 |

## Music and karaoke

- **Jukebox:** a song costs **20 ₴**, 30-second preview, at most **2** waiting songs per player per hall, 1 s gap between songs. Titles come from a "Top 100 golden hits of independent Ukraine" list; audio is fetched as a preview and never stored.
- **Karaoke:** a line of singers. Your turn lasts up to **3 minutes** and the next singer has 20 s to accept. Original songs are split into syllables, one per beat, and you are judged on timing (within 0.1 s is best, within 0.2 s is good). Reward 70 ₴.
- **Voice chat:** peer-to-peer (WebRTC) between players in the same hall, with an optional TURN server.

## Social

- **Aura:** a rating players give each other. +1 per gift, to one person once per 24 h, at most 3 gifts per 24 h. You cannot give to yourself, and new accounts (under 10 min) or players without a nickname cannot give.
- **Invite links:** every player has a code (`barboss.bar/i/<code>`); whoever opens it is remembered as invited by that player.
- **Pets:** the street cat (can be fed and petted, 90 s before it is hungry again) and your own pet (8 s). Feeding pays a little fun and social and costs one portion of pet food.

## Wall ads

Five ad slots on the bar wall rotate every 8 s. A player submits a picture (up to 5 frames) and a bid; the admin approves it and confirms payment (outside the game for now). The highest paid bid runs for 24 hours. Statuses: pending, approved, paid, live, ended, rejected. Advertisers see unique views, opens and link clicks per day.

## Admin and operations

- **`/admin`** (password): overview, users, block or wipe a player, review ad bids, change interior style. Admins show a badge in the world.
- **Telegram bot** for the owner: answers questions and pushes alerts; only the configured chat is served.
- **Analytics:** visits (device, new or known address as a salted hash), optional Umami.
- **`/?test`:** a crowd test that fills the hall with computer guests.
- **Staging only:** free play money and debug tools (`APP_ENV=staging`).
