import type { Link } from './net/link';
import { LinkNotice } from './ui/LinkNotice';
import { useLink } from './ui/useLink';
import type { RaidEnd, RaidFeedMsg, RaidLobbyMsg, RaidNote, RaidSnap } from './game/raid/net';
import type { ActiveBoost } from './game/cityBoosts';
import type { LobbyView } from './ui/RaidLobby';
import { HallProfile } from './ui/HallProfile';
import type { BenchItem, RaidGear } from './game/raid/bench';
import { RAID_ITEM_NAMES } from './game/raid/names';
import type { RaidResultView, RaidView } from './ui/RaidHud';
import type { RoundResultView, RoundView } from './ui/RaidRound';
import type { RoundEffectMsg, RoundPhaseMsg, RoundSiteMsg } from './game/raid/roundnet';
import type { RoleId } from './game/raid/roles';
import type { FeedItem } from './ui/RaidKit';
import { syncClock } from './net/clock';
import { lazy, Suspense, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { DEFAULT_APPEARANCE, type Appearance } from './models/look';
import { COCKTAILS, HOUSE_ADS, MENU, WATER_EFFECT, type Ad, type Beverage, type Reward, type Secret } from './game/content';
import { adStore } from './net/ads';
import { enterHall, type DuelMessage, type BarEvent, type PumpEvent, type Hall, type Karaoke as Sung, type LineMove } from './net/hall';
import type { JukeboxState, LineState } from './game/queue';
import { Watch } from './ui/Watch';
import { Inventory } from './ui/Inventory';
import { type Carried, STOCK_EFFECT } from './game/bag';
import { DESIGNS, UPGRADE_NAME, levelOf, type Gear } from './game/upgrades';
import { cannotSmoke, firstSmokable, isLighter, lighterOf, type Lighter, type Smokable } from './game/smoking';
import { FAR as EARSHOT, ME, Voice } from './net/voice';
import { asProfile, refusal, store, testMoney, type Profile, type PublicProfile } from './net/store';
import { EMPTY_PASSPORT, EMPTY_PROFILE_DETAILS, isSafeSocialUrl, passportReady, type Passport, type ProfileDetails } from './models/profile';
import { Engine, type GameEvent, type Goal, type Hud as HudState, type Menu } from './scene/Engine';
import { SmokeBar } from './ui/SmokeBar';
import { Bell } from './ui/Bell';
import { DrinkBar } from './ui/DrinkBar';
import { Hud } from './ui/Hud';
import { Chat } from './ui/Chat';
import { Listener } from './net/listen';
import { mentions, type ChatLine } from './game/chat';
import { Wheel } from './ui/Wheel';
import { ALL_GOALS, Guide, Rules, nextGoal, readGuide, readRules, saveGuide, saveRules } from './ui/Onboarding';
import { LAST, firstGap, type Step } from './ui/onboardSteps';
import { Welcome, type Beat } from './ui/Welcome';
import { AdView, BidForm } from './ui/Ads';
import { Account } from './ui/Account';
import { SignIn } from './ui/SignIn';
import { MicGate } from './ui/MicGate';
import { GameContext, type GameLink } from './ui/gameLink';
import { Start } from './ui/Start';
import { useTelegram } from './ui/TelegramLink';
import { askMic, type MicProblem } from './net/mic';
import { elsewhereNow, logout, mailState } from './net/account';
import { Invite } from './ui/Invite';
import { Till } from './ui/Till';
import { catchInvite, catchTable, claimInvite, inviterOf, takeTable, waitingInvite, type Inviter } from './net/invite';
import { BusRide } from './ui/BusRide';
import { useMaze } from './ui/useMaze';
import { TableCall } from './ui/TableCall';
import { GamePicker, PlayerPicker, TableGame, VsComputer, type TableKind } from './ui/TableGame';
import { DUELS, Duel, type Rival } from './ui/Duel';
import { isMatch, isSolo, type SoloGame } from './game/games';
import { isBot } from './game/botId';
import type { PuzzleGame } from './game/puzzles';
import { match } from './net/match';
import { party } from './net/party';
import { CallCard, Match } from './ui/Match';
import { Modal } from './ui/Modals';
import { OrderTicket } from './ui/OrderTicket';
import { PumpTask } from './ui/PumpTask';
import type { PumpView } from './game/pump';
import type { BarOrder, BarTicket } from './game/barorders';
import { judgeMix } from './game/logic';
import { feedRefusal } from './game/feeding';
import { Stick } from './ui/Stick';
import { TestPanel } from './ui/TestPanel';
import { DebugTools } from './ui/DebugTools';
import { DEBUG } from './env';
import { api as adminApi } from './admin/api';
import { counterBell, ding, doorbell, knock, level, mixer, muffle, raidSound, roomMusicOn, setDeaf, setMusic, setRoomMusic, splash } from './ui/sound';
import { useFriends } from './ui/useFriends';
import { Jukebox, hallSound } from './ui/Jukebox';

const GO_ERRORS: Record<string, string> = { no_room: 'Такої кімнати немає', no_access: 'Потрібне посилання з ключем', full: 'У кімнаті немає місць', closed: 'Власник змінив доступ: ви знову в барі', too_fast: 'Занадто швидко. Спробуйте за секунду' };
import { jukebox } from './ui/hitplayer';
import { Dying, LastChance, Summary } from './ui/Over';
import { loading } from './loading';
import { track } from './game/stats';
import { RoomNav, RoomStatus } from './ui/RoomNav';
import type { RoomType } from './game/rooms';
import { Hint } from './ui/Hint';
import { Poly } from './ui/Icons';
import { PlayerCard } from './ui/PlayerCard';
import { auraLine, type PlayerStats } from './game/ranks';
import './ui/lowpoly.css';
import './ui/volume.css';
// The maze panel loads with the maze (it is never on the first screen).
// The piano opens only at the piano.
const PuzzleScreen = lazy(() => import('./ui/PuzzlePlay'));
const Onboard = lazy(() => import('./ui/Onboard').then((m) => ({ default: m.Onboard })));
const InfoBoard = lazy(() => import('./ui/InfoBoard').then((m) => ({ default: m.InfoBoard })));
const PlayWith = lazy(() => import('./ui/PlayWith').then((m) => ({ default: m.PlayWith })));
const Party = lazy(() => import('./ui/Party').then((m) => ({ default: m.Party })));
const Shift = lazy(() => import('./ui/Shift').then((m) => ({ default: m.Shift })));
const Cameras = lazy(() => import('./ui/Cameras').then((m) => ({ default: m.Cameras })));
const TvLayer = lazy(() => import('./ui/TvLayer').then((m) => ({ default: m.TvLayer })));
const Telly = lazy(() => import('./ui/Telly').then((m) => ({ default: m.Telly })));
const Piano = lazy(() => import('./ui/Piano').then((m) => ({ default: m.Piano })));
const RaidHud = lazy(() => import('./ui/RaidHud').then((m) => ({ default: m.RaidHud })));
const RaidLobby = lazy(() => import('./ui/RaidLobby').then((m) => ({ default: m.RaidLobby })));
const RaidDoor = lazy(() => import('./ui/RaidLobby').then((m) => ({ default: m.RaidDoor })));
const RaidInvite = lazy(() => import('./ui/RaidLobby').then((m) => ({ default: m.RaidInvite })));
const RaidMap = lazy(() => import('./ui/RaidMap').then((m) => ({ default: m.RaidMap })));
const MateBars = lazy(() => import('./ui/RaidMap').then((m) => ({ default: m.MateBars })));
const KillFeed = lazy(() => import('./ui/RaidKit').then((m) => ({ default: m.KillFeed })));
const RaidResult = lazy(() => import('./ui/RaidHud').then((m) => ({ default: m.RaidResult })));
const RoundHud = lazy(() => import('./ui/RaidRound').then((m) => ({ default: m.RoundHud })));
const RoundResult = lazy(() => import('./ui/RaidRound').then((m) => ({ default: m.RoundResult })));
const MazeHud = lazy(() => import('./ui/MazeHud').then((m) => ({ default: m.MazeHud })));
const BusSchedule = lazy(() => import('./ui/BusSchedule').then((m) => ({ default: m.BusSchedule })));
const Editor = lazy(() => import('./ui/Editor').then((m) => ({ default: m.Editor })));
const MyRoom = lazy(() => import('./ui/MyRoom').then((m) => ({ default: m.MyRoom })));
const CityRideHud = lazy(() => import('./ui/CityRideHud').then((m) => ({ default: m.CityRideHud })));
// Screens behind a door: each loads when it is first opened, so the first screen stays small.
const Karaoke = lazy(() => import('./ui/Karaoke').then((m) => ({ default: m.Karaoke })));
const Wallet = lazy(() => import('./ui/Wallet').then((m) => ({ default: m.Wallet })));
const Arcade = lazy(() => import('./ui/Games').then((m) => ({ default: m.Arcade })));
const Dice = lazy(() => import('./ui/Games').then((m) => ({ default: m.Dice })));
const AdminRoom = lazy(() => import('./ui/Staff').then((m) => ({ default: m.AdminRoom })));
const StaffDoor = lazy(() => import('./ui/Staff').then((m) => ({ default: m.StaffDoor })));
const DrinkMenu = lazy(() => import('./ui/DrinkMenu').then((m) => ({ default: m.DrinkMenu })));
const Pharmacy = lazy(() => import('./ui/Pharmacy').then((m) => ({ default: m.Pharmacy })));
const Vending = lazy(() => import('./ui/Vending').then((m) => ({ default: m.Vending })));
const Zoo = lazy(() => import('./ui/Zoo').then((m) => ({ default: m.Zoo })));
const Atm = lazy(() => import('./ui/Atm').then((m) => ({ default: m.Atm })));
const Dishwash = lazy(() => import('./ui/Dishwash').then((m) => ({ default: m.Dishwash })));
import './ui/passport.css';

type Open = { type: 'puzzle'; game: PuzzleGame } | Exclude<GameEvent, { type: 'bell' | 'endWork' | 'smoke' | 'washed' | 'did' | 'door' | 'duel' | 'mic' | 'aura' | 'mute' | 'room-entered' | 'roomexit' | 'feed' | 'bus' | 'butt' | 'glass' | 'smoked' }> | { type: 'myroom' } | { type: 'bid'; slot: number; fresh?: boolean } | { type: 'games'; simId: string; name: string; real: boolean } | { type: 'menu'; at?: 'table'; first?: SoloGame } | { type: 'table'; game: TableKind } | { type: 'invite'; game: TableKind } | { type: 'vs'; game: TableKind } | null;

catchInvite(); catchTable();
const readView = () => { try { return localStorage.getItem('bb-view') === '1'; } catch { return false; } };
/** How loud the others are while this player changes the look in the wardrobe. */
const DRESSING_VOICE = 0.3;
const TOUCH = matchMedia('(pointer: coarse)').matches, TEST = DEBUG && new URLSearchParams(location.search).has('test');

const gearOf = (raw: unknown): Promise<RaidGear> => import('./game/raid/bench').then((m) => m.sanitizeRaidGear(raw));

export default function App() {
  const mount = useRef<HTMLDivElement>(null);
  const engine = useRef<Engine | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [details, setDetails] = useState<ProfileDetails>(EMPTY_PROFILE_DETAILS);
  const [look, setLook] = useState<Appearance>(DEFAULT_APPEARANCE);
  const [passport, setPassport] = useState<Passport>(EMPTY_PASSPORT);
  /** The barman's welcome for a new guest: 'walk' while the hero goes in, then his lines. */
  const [welcome, setWelcome] = useState<Beat | 'walk' | null>(null), [sipping, setSipping] = useState(false);
  const [ready, setReady] = useState(false);
  const [firstStep, setFirstStep] = useState<Step>(0);
  const [screen, setScreen] = useState<'title' | 'quick' | 'edit' | 'play'>('title');
  const [learned, setLearned] = useState<Goal[]>(ALL_GOALS);
  const [agreed, setAgreed] = useState(readRules);
  const [hud, setHud] = useState<HudState | null>(null);
  const [menu, setMenu] = useState<Menu | null>(null);
  const [open, setOpen] = useState<Open>(null), [onBus, setOnBus] = useState<{ from: string; to: string; depart: number; arrive: number } | null>(null), [phone, setPhone] = useState(false);
  const [currentRoom, setCurrentRoom] = useState<RoomType | null>(null);
  const [showRoomNav, setShowRoomNav] = useState(false);
  const hall = useRef<Hall | null>(null), voice = useRef<Voice | null>(null);
  /** The other people at this player's game table (id → name), wherever they stand: they hear only each other. */
  const circle = useRef(new Map<string, string>());
  const [chatOpen, setChatOpen] = useState(false), [chatLines, setChatLines] = useState<ChatLine[]>([]), [unread, setUnread] = useState(0), [called, setCalled] = useState(false);
  const chatOpenRef = useRef(false), nickRef = useRef<string | null>(null);
  chatOpenRef.current = chatOpen; nickRef.current = profile?.nick ?? null;
  const [mic, setMic] = useState(false), [ear, setEar] = useState(() => !mixer.get().off), musicPaused = useRef(false), [inviting, setInviting] = useState(false), [inviter, setInviter] = useState<Inviter | null>(null), [saving, setSaving] = useState(false), [walletOpen, setWalletOpen] = useState(false);
  const [editFrom, setEditFrom] = useState<'quick' | 'play'>('quick'), [myStats, setMyStats] = useState<PlayerStats | null | undefined>(undefined), [bare, setBare] = useState(false), [backRoom, setBackRoom] = useState<'office' | 'guard' | null>(null), [isAdmin, setIsAdmin] = useState(false);
  /** Inside a staff or security room: the game's own controls are put away. */
  const office = backRoom !== null;
  const dressRef = useRef<() => void>(() => undefined);
  useEffect(() => { void adminApi.signedIn().then(setIsAdmin); void syncClock(); }, []);
  // A friend link was opened on this device: show who sent it on the first screen.
  useEffect(() => { const code = waitingInvite(); if (code) void inviterOf(code).then(setInviter); }, []);
  const [email, setEmail] = useState<string | null>(null), [signin, setSignin] = useState(false), [micGate, setMicGate] = useState<{ problem: MicProblem | null; busy: boolean } | null>(null), [entering, setEntering] = useState(false), [startError, setStartError] = useState('');
  /** The hero is in the bar on another device, or was just taken from this one; `take` says the next entry takes control. */
  const [elsewhere, setElsewhere] = useState<'open' | 'taken' | null>(null), take = useRef(false);
  const refreshMail = useCallback(() => { void mailState().then((m) => setEmail(m.email), () => setEmail(null)); }, []);
  const [rival, setRival] = useState<Rival | null>(null);
  const [inbox, setInbox] = useState<DuelMessage[]>([]);
  const [call, setCall] = useState<DuelMessage | null>(null);
  const [machine, setMachine] = useState<JukeboxState | null>(null), [line, setLine] = useState<LineState | null>(null), [ordering, setOrdering] = useState<number | null>(null), [orderError, setOrderError] = useState(''), [lineBusy, setLineBusy] = useState(false), [lineError, setLineError] = useState('');
  const heard = useSyncExternalStore(jukebox.subscribe, () => jukebox.now), muted = useSyncExternalStore(jukebox.subscribe, () => jukebox.muted);
  const [watching, setWatching] = useState<Sung | null>(null);
  useEffect(() => { if (import.meta.env.DEV || import.meta.env.VITE_APP_ENV === 'staging') Object.assign(window, { __watch: setWatching, __open: setOpen, __engine: engine }); }, []);
  useEffect(() => { engine.current?.phone(phone); return () => engine.current?.phone(false); }, [phone]);
  const [toast, setToast] = useState('');
  const [link, setLink] = useState<Link>('on'), linkState = useLink(link);
  const [playerCard, setPlayerCard] = useState<{ simId: string; profile: PublicProfile | null; loading: boolean; error: string; asking?: boolean; friendError?: string } | null>(null);
  const friends = useFriends();
  const maze = useMaze(engine, hall, friends.list, setProfile);
  const mix = useSyncExternalStore(mixer.subscribe, mixer.get);
  const cardRequest = useRef(0);
  const [busy, setBusy] = useState(false);
  // Telegram: whether this server has a login bot, and the state of the last unlink.
  const [tgOn, setTgOn] = useState(false), [tgBusy, setTgBusy] = useState(false), [tgError, setTgError] = useState('');
  useEffect(() => { void store.telegramOn().then(setTgOn); }, []);
  const tgSaved = (p: Profile) => { setProfile((old) => old && { ...old, tg_username: p.tg_username ?? null, tg_id: p.tg_id ?? null }); setDetails((d) => ({ ...d, socials: p.socials, share_socials: d.share_socials })); };
  const unlinkTelegram = async () => { setTgBusy(true); setTgError(''); try { tgSaved(await store.unlinkTelegram()); } catch (e) { setTgError((e as Error).message); } finally { setTgBusy(false); } };
  const tgRow = { enabled: tgOn, linked: profile?.tg_id != null, username: profile?.tg_username ?? null, busy: tgBusy, error: tgError, onLinked: (p: object) => { setTgError(''); tgSaved(asProfile(p)); say('Telegram підключено'); }, onUnlink: () => void unlinkTelegram() };
  // Signing in with a Telegram account that is already linked: the bot asks "this is me", then the server swaps this device's session for that hero's.
  const tgIn = useTelegram('signin', tgOn && screen === 'title', () => location.reload());
  // On the sign-up the links are read again whenever the page comes back into view: Telegram's window, another tab or the account window may have changed them.
  useEffect(() => {
    if (screen !== 'quick') return;
    const sync = () => {
      if (document.visibilityState !== 'visible') return;
      refreshMail();
      void store.profile().then((p) => setProfile((old) => old && { ...old, tg_username: p.tg_username ?? null, tg_id: p.tg_id ?? null }), () => undefined);
    };
    sync();
    addEventListener('focus', sync); document.addEventListener('visibilitychange', sync);
    return () => { removeEventListener('focus', sync); document.removeEventListener('visibilitychange', sync); };
  }, [screen, refreshMail]);
  const [music, setMusicOn] = useState(false);
  const [hint, setHint] = useState(''), [first, setFirst] = useState(() => readView());
  useEffect(() => { if (ready) engine.current?.view(first); try { localStorage.setItem('bb-view', first ? '1' : '3'); } catch { /* private mode */ } }, [first, ready]);
  const [ads, setAds] = useState<Ad[]>(HOUSE_ADS);
  const lookRef = useRef(look);
  lookRef.current = look;

  const say = useCallback((t: string) => setToast(t), []);
  /** A figure in the hall (by its id: friends and voice work), or a name from the guest list (the card only). */
  const showPlayerCard = useCallback(async (target: string | { nick: string }) => {
    const request = ++cardRequest.current, simId = typeof target === 'string' ? target : '';
    setPlayerCard({ simId, profile: null, loading: true, error: '' });
    try {
      const card = await store.playerCard(target);
      if (request === cardRequest.current) setPlayerCard({ simId, profile: card, loading: false, error: '' });
    } catch (e) {
      if (request === cardRequest.current) setPlayerCard({ simId, profile: null, loading: false, error: (e as Error).message });
    }
  }, []);
  const closePlayerCard = () => { cardRequest.current++; setPlayerCard(null); };
  /** «Додати в друзі» on a card: shows as sent at once; the server's answer (or its refusal) follows. Asking back someone who asked first accepts. */
  const askFriend = () => {
    const c = playerCard; if (!c?.profile) return;
    const was = c.profile.friend ?? 'none', set = (f: Partial<NonNullable<typeof playerCard>>) => setPlayerCard((p) => (p && p.simId === c.simId ? { ...p, ...f } : p));
    set({ asking: true, friendError: '', profile: { ...c.profile, friend: was === 'in' ? 'yes' : 'out' } });
    void store.askFriend(c.simId).then((state) => { set({ asking: false, profile: { ...c.profile!, friend: state } }); if (state === 'yes') ding(); void friends.reload(); },
      (e: Error) => set({ asking: false, friendError: e.message, profile: { ...c.profile!, friend: was } }));
  };
  /** A player's own volume and mute; the voice line follows at once. */
  const personMute = (simId: string, nick: string, on: boolean) => { mixer.setPerson(nick, { mute: on }); voice.current?.mute(simId, on); };
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 2800); return () => clearTimeout(t); }, [toast]);

  /** Runs a store action once at a time, updates the wallet and reports problems. */
  const busyRef = useRef(false);
  const run = useCallback(async <T extends Profile>(job: () => Promise<T>): Promise<T | null> => {
    if (busyRef.current) return null;
    busyRef.current = true; setBusy(true);
    try { const p = await job(); setProfile(p); return p; } catch (e) { say((e as Error).message); return null; } finally { busyRef.current = false; setBusy(false); }
  }, [say]);
  /** What was smoked last: the gesture menu's «Закурити» lights the same again. */
  // Upgraded designs reach the hero's own hands; others get them with the look the server fills in.
  const gearKey = JSON.stringify(profile?.gear ?? {});
  useEffect(() => { engine.current?.setGear(JSON.parse(gearKey) as Gear); }, [gearKey, ready]);
  const lastSmoke = useRef<Smokable | null>(null);
  /** The lighter the player picked in the inventory (kept on this device); the best one owned when none was, or it is gone. */
  const [picked, setPicked] = useState<Lighter | null>(() => { try { const l = localStorage.getItem('barboss-lighter'); return l && isLighter(l) ? l : null; } catch { return null; } });
  const pick = useCallback((l: Lighter) => { setPicked(l); try { localStorage.setItem('barboss-lighter', l); } catch { /* private mode */ } }, []);
  /** The cellar is lit only by a bought lighter (matches do not count): the one picked, else the best owned. */
  const bagKey = JSON.stringify(['lighter-petrol', 'lighter-clip', 'lighter'].filter((l) => (profile?.bag[l] ?? 0) > 0));
  useEffect(() => {
    const own = JSON.parse(bagKey) as Lighter[], bag = Object.fromEntries(own.map((l) => [l, 1])), kind = lighterOf(bag, picked === 'matches' ? null : picked);
    engine.current?.setCellarLighter(kind === 'matches' ? null : kind, kind === 'matches' ? 0 : levelOf(JSON.parse(gearKey) as Gear, kind));
  }, [bagKey, picked, gearKey, ready]);
  const out = !!hud?.out;
  /**
   * Starts smoking `kind`; whatever else was smoked is put out first. A cigarette's pack comes out and nothing is taken until «Взяти
   * цигарку»; a heated stick or the vape is taken out of the pocket on the server at once, then warms up.
   */
  const light = useCallback((kind: Smokable) => {
    const e = engine.current;
    if (!profile || !e) return;
    if (e.smokingKind === kind) return;
    if (!out) return say('Курити можна тільки надворі');
    const no = cannotSmoke(kind, profile);
    if (no) return say(no);
    e.putOut();
    lastSmoke.current = kind;
    if (kind === 'cig') return e.smokeCigarette('cig', lighterOf(profile.bag, picked));
    void run(() => store.lightUp(kind)).then((p) => p && engine.current?.smokeCigarette(kind, lighterOf(p.bag, picked)));
  }, [profile, out, say, run, picked]);
  /** One cigarette out of the pack: the server counts it; with none left, the pack is put away. */
  const takeCig = useCallback(() => { void run(() => store.lightUp('cig')).then((p) => { if (p) engine.current?.takeCig(); else engine.current?.putOut(); }); }, [run]);
  const purse = useRef(0); purse.current = profile?.wallet ?? 0;
  const reward = useCallback((kind: Reward) => run(() => store.reward(kind)).then((p) => { if (p) { const paid = p.wallet - purse.current; ding(); track.earn(paid); say(paid ? `+${paid} ₴` : 'Каса порожня: сьогодні без зарплати'); } }), [run, say]);

  // Games with other people: the server runs them, this only shows them.
  const game = useSyncExternalStore(match.subscribe, match.get), invite = useSyncExternalStore(match.subscribe, match.getCall), online = useSyncExternalStore(match.subscribe, match.getPeople), atTable = useSyncExternalStore(party.subscribe, party.get), tableCall = useSyncExternalStore(party.subscribe, party.getCall), inGame = game.phase !== 'idle' || atTable.phase !== 'idle';
  useEffect(() => { if (inGame) { setOpen(null); setMenu(null); } }, [inGame]);
  useEffect(() => { if (open || inGame) setPhone(false); }, [open, inGame]);
  const full = inGame || open?.type === 'puzzle' || open?.type === 'menu' || open?.type === 'table' || open?.type === 'invite' || open?.type === 'vs' || open?.type === 'dice' || open?.type === 'atm' || open?.type === 'timetable' || open?.type === 'dishwash' || open?.type === 'tv' || (!!open && isSolo(open.type));
  useEffect(() => { if (engine.current) engine.current.covered = full; }, [full]);
  const [inCity, setInCity] = useState(false);
  const [cityBoosts, setCityBoosts] = useState<ActiveBoost[]>([]);
  const [cityRideState, setCityRideState] = useState<{ loading: boolean; failedTiles: [number, number][]; atBoundary: boolean } | null>(null);
  const reload = useCallback(() => { void store.load().then(setProfile, () => undefined); }, []);
  useEffect(() => { if (game.end) { engine.current?.feed({ fun: 15, social: 10 }); if (game.end.prize) { ding(); track.earn(game.end.prize); reload(); } } }, [game.end, reload]);
  useEffect(() => { const f = (e: Event) => { const pay = (e as CustomEvent<{ pay: number }>).detail.pay; if (pay > 0) { ding(); track.earn(pay); reload(); } }; addEventListener('bb-piano-pay', f); return () => removeEventListener('bb-piano-pay', f); }, [reload]);
  // The first counter kept by a player: their line of orders, and a guest's own order in somebody else's line.
  const [line1, setBarLine] = useState<BarOrder[]>([]), [ticket, setTicket] = useState<BarTicket | null>(null), [mixing, setMixing] = useState({ busy: false, attempt: 0, note: '' });
  const barSeen = useRef({ line: 0, waiting: false, working: false });
  /** The server paid for a drink served or a song sung. */
  useEffect(() => { const f = (e: Event) => { const pay = (e as CustomEvent<{ pay: number }>).detail.pay; if (pay > 0) { ding(); track.earn(pay); say(`+${pay} ₴`); reload(); } }; addEventListener('bb-paid', f); return () => removeEventListener('bb-paid', f); }, [reload, say]);
  const prize = useCallback((n: number) => { engine.current?.feed({ fun: 25 }); ding(); track.earn(n); reload(); }, [reload]);
  const quitGame = useCallback(() => { match.leave(); engine.current?.stopPlaying(); }, []);
  const quitTable = useCallback(() => { party.leave(); engine.current?.stopPlaying(); }, []);
  // A prize at a company table, the same way as at a game for two.
  const tablePrize = atTable.table?.result?.prize[atTable.me] ?? 0;
  useEffect(() => { if (atTable.table?.phase === 'end') { engine.current?.feed({ fun: 15, social: 15 }); if (tablePrize) { ding(); track.earn(tablePrize); reload(); } } }, [atTable.table?.phase, tablePrize, reload]);
  const puck = useCallback(() => match.puck, []);

  const onEvent = useRef<(e: GameEvent) => void>(() => undefined);
  const learn = (list: Goal[]) => { setLearned(list); saveGuide(list); };
  onEvent.current = (e) => {
    if (e.type === 'city') { setInCity(e.on); if (!e.on) setCityRideState(null); return; }
    if (e.type === 'cityBoosts') { setCityBoosts(e.active); return; }
    if (e.type === 'cityRide') { setCityRideState({ loading: e.loading, failedTiles: e.failedTiles, atBoundary: e.atBoundary }); return; }
    if (maze.onEvent(e)) return;
    if (e.type === 'door') return doorbell();
    if (e.type === 'profile') return void showPlayerCard(e.simId);
    if (e.type === 'room-entered') return setCurrentRoom(e.roomType);
    if (e.type === 'did') {
      if (learned.includes(e.what)) return;
      const list = [...learned, e.what];
      learn(list);
      if (!nextGoal(list)) say('Тепер ви тут свої. Гарного вечора!');
      return;
    }
    if (e.type === 'adseen') return adStore.look(e.slot, 'look');
    if (e.type === 'roomexit') return hall.current?.go('main');
    if (e.type === 'music') return setOpen(e);
    if (e.type === 'security') { setOpen(null); setBackRoom('guard'); return engine.current?.enterSecurity(); }
    if (e.type === 'handwash') { splash(); return say('Руки вимито'); }
    if (e.type === 'looks') return dressRef.current();
    if (e.type === 'roommusic') { const on = !roomMusicOn(); setRoomMusic(on); return say(on ? 'Музика в ігровій ввімкнена: її чути лише там' : 'Музику в ігровій вимкнено'); }
    if (e.type === 'mic') return void toggleMic();
    if (e.type === 'mute') { const nick = engine.current?.nameOf(e.simId) ?? 'Гість', on = !mixer.person(nick).mute; personMute(e.simId, nick, on); return say(on ? 'Ви більше не чуєте одне одного' : 'Голос знову ввімкнено'); }
    // The server says what the butt did to the aura; the line names the result first.
    if (e.type === 'glass') return void store.returnGlass(e.place).then((r) => {
      setProfile((p) => p && { ...p, aura: r.aura });
      if (!r.delta) return;
      if (r.delta > 0) ding(); else knock();
      say(auraLine(r.delta));
    }, (x: Error) => say(x.message));
    if (e.type === 'butt') return void store.dropButt(e.place, e.at).then((r) => {
      setProfile((p) => p && { ...p, aura: r.aura });
      if (!r.delta) return;
      if (r.delta > 0) ding(); else knock();
      say(auraLine(r.delta));
    }, (x: Error) => say(x.message));
    // The officer saw it: the server checks the light, the place and his distance again, and takes the aura.
    if (e.type === 'aura') return void store.giveAura(e.simId).then(() => { ding(); say(`+1 аура для ${engine.current?.nameOf(e.simId)}`); }, (x: Error) => say(x.message));
    if (e.type === 'duel') { track.game('duel'); return setRival({ id: e.simId, name: e.name, real: e.real }); }
    if (e.type === 'clean') return say('Увесь посуд чистий');
    if (e.type === 'bell') { counterBell(); return say('Пилип іде до стійки'); }
    if (e.type === 'feed') {
      const wait = engine.current?.feedWait(e.target) ?? -1, no = feedRefusal(wait, !!profile?.pet_food);
      if (no) return say(no);
      return void run(() => store.use('pet_food')).then((p) => p && engine.current?.feedPet(e.target));
    }
    if (e.type === 'washed') void reward('dishes');
    else if (e.type === 'smoke') light(lastSmoke.current ?? firstSmokable(profile));
    else if (e.type === 'smoked') {
      // A cigarette finished: the pack comes out again, if there is one in it; «Сховати» puts it away.
      if (e.kind === 'cig' && profile && !cannotSmoke('cig', profile)) engine.current?.smokeCigarette('cig', lighterOf(profile.bag, picked));
    } else if (e.type === 'water') {
      ding(); say('Пиш воду');
      engine.current?.feed(WATER_EFFECT.gives);
    } else if (e.type === 'endWork') { barSeen.current.working = false; hall.current?.tend(false); setBarLine([]); setOpen((o) => (o?.type === 'work' ? null : o)); }
    else if (e.type === 'work') { barSeen.current.working = true; hall.current?.tend(true); setMixing({ busy: false, attempt: 0, note: '' }); setOpen(e); }
    else if (e.type === 'bus') setOnBus(e.on ? { from: e.from, to: e.to, depart: e.depart, arrive: e.arrive } : null);
    else if (isMatch(e.type)) setOpen({ type: 'table', game: e.type });
    else if (e.type === 'tablegames') setOpen({ type: 'menu', at: 'table' });
    // A games machine opens the launcher first, with its own game ready under the finger.
    else if (isSolo(e.type)) setOpen({ type: 'menu', first: e.type });
    else { if (['dice', 'karaoke'].includes(e.type)) track.game(e.type); setOpen(e); }
  };

  useEffect(() => {
    const en = new Engine(mount.current!, { onMenu: setMenu, onEvent: (e) => onEvent.current(e), onHud: setHud, onHint: setHint });
    engine.current = en;
    // The television's player is its own chunk: it loads when the lounge first asks for it.
    let tvOff = () => undefined as void, tvPlace: ((s: { pts: [number, number][]; dist: number } | null, l: boolean) => void) | null = null;
    void import('./ui/tvPlayer').then(({ tv }) => { tvPlace = (s, l) => tv.place(s, l); tvOff = tv.subscribe(() => en.tvLive(tv.snap.status === 'on')); });
    // The television must never stop the scene's frame.
    en.onTv = (screen, lounge) => { try { tvPlace?.(screen, lounge); } catch (e) { console.error(e); } };
    en.cityOn = import.meta.env.DEV || import.meta.env.VITE_CITY_ON === '1';
    if (import.meta.env.DEV) Object.assign(window, { engine: en });
    let dead = false;
    void (async () => {
      const p = await store.load().catch((e: Error) => { if (!dead) say(e.message); return null; });
      const a = p?.appearance ?? DEFAULT_APPEARANCE;
      if (dead) return;
      if (p) void claimInvite();
      setProfile(p ?? { ...EMPTY_PROFILE_DETAILS, wallet: 0, cigarettes: 0, snack: 0, coffee: 0, pet_food: 0, bag: {}, appearance: null, nick: null, aura: 0, owned: [] });
      setDetails(p ?? EMPTY_PROFILE_DETAILS);
      if (p) setPassport({ age: p.age, city: p.city, trait: p.trait });
      setLook({ ...a, name: p?.nick ?? '' });
      try { await en.init(a); } catch (e) { console.error(e); if (!dead) loading.fail(); return; } // the loading screen still covers the game: it tells what happened and offers to try again
      if (dead) return;
      const forced = DEBUG ? new URLSearchParams(location.search).get('screen') : null;
      if (forced === 'quick') { setScreen('quick'); en.setMode('edit'); }
      else if (forced === 'title') { setScreen('title'); en.setMode('title'); }
      // A hero that already exists waits on the title screen as a badge; the player chooses to go in.
      if (!forced && p) void mailState().then((m) => { if (!dead) setEmail(m.email); }, () => undefined);
      setReady(true);
      await en.shown(); if (dead) return;
      loading.done();
      void adStore.current().then((list) => { if (!dead) { setAds(list); en.setAds(list); } });
    })().catch((e: unknown) => { console.error(e); if (!dead) loading.fail(); });
    return () => { dead = true; tvOff(); en.onTv = null; tvPlace?.(null, false); en.dispose(); };
  }, [say]);

  const live = ready && agreed && screen === 'play', playing = live && !hud?.over, goal = playing && !welcome ? nextGoal(learned) : null;
  // In the wardrobe from the bar the player stays in the hall: the others see them see-through, and they still see and hear everyone.
  // While the look changes the hall is heard from afar: voices drop to a third, back at once on return.
  const dressingRef = useRef(false); dressingRef.current = screen === 'edit';
  useEffect(() => voice.current?.volumes(), [screen]);
  // Everybody at one game table, or in a game for two, talks only with the others there, from any room; computer guests have no voice.
  const mates = [...(atTable.table?.people ?? []).filter((p) => p.id !== atTable.me && !isBot(p.id)).map((p) => `${p.id}\t${p.name}`), ...(game.phase === 'play' && game.rival ? [`${game.rival.id}\t${game.rival.name}`] : [])].join('\n');
  useEffect(() => {
    circle.current = new Map(mates ? mates.split('\n').map((x) => x.split('\t') as [string, string]) : []);
    voice.current?.setCircle([...circle.current.keys()]);
    return () => voice.current?.setCircle(null);
  }, [mates, playing]);
  const inHall = playing || (ready && agreed && screen === 'edit' && editFrom === 'play' && !hud?.over);
  /** The end of a life clears the screen: no windows, no wheel, no music. */
  useEffect(() => { if (hud?.over) { setOpen(null); setMenu(null); setRival(null); match.leave(); jukebox.stop(); setMusic(false); setMusicOn(false); } }, [!!hud?.over]);
  /** A friend's table link was opened: join that game as soon as the hall is connected. */
  useEffect(() => { if (playing) { const c = takeTable(); if (c) { if (c.length >= 9) party.join(c); else match.join(c); } } }, [playing]);
  useEffect(() => {
    if (!inHall || !engine.current) return;
    const h = enterHall(engine.current, () => lookRef.current, (m) => {
      if (m.kind !== 'ask') return setInbox((list) => [...list, m]);
      setCall((c) => c ?? m);
    }, (m) => void v.receive(m), (aura, delta) => { if (delta > 0) ding(); else knock(); say(auraLine(delta)); setProfile((p) => p && { ...p, aura }); }, (k) => setWatching((w) => (k.on ? k : w?.id === k.id ? null : w)), (j) => { setMachine(j); jukebox.hall(j.vol ?? 1); void jukebox.follow(j.now); }, setLine, (id, ear) => voice.current?.hear(id, ear), (lines, fresh) => {
      setChatLines((old) => { const seen = new Set(fresh ? old.map((l) => l.id) : []); return [...(fresh ? old : []), ...lines.filter((l) => !seen.has(l.id))].slice(-150); });
      if (!fresh || chatOpenRef.current) return;
      const mine = nickRef.current, news = lines.filter((l) => l.kind === 'say' && l.from !== mine);
      if (news.length) setUnread((n) => n + news.length);
      if (news.some((l) => mentions(l.text, mine))) { setCalled(true); ding(); }
    }, undefined, (error) => say(GO_ERRORS[error] ?? 'Не вдалося зайти в кімнату'), (from, state) => { ding(); say(state === 'yes' ? `${from} тепер у ваших друзях` : `${from} хоче додати вас у друзі. Відповісти можна в телефоні`); void friends.reload(); }, {
      take: take.current,
      // One hero, one device: back to the ID card, from where the player may take control again.
      onLink: setLink,
      onLost: (why) => { setLink('on'); take.current = false; setWelcome(null); setElsewhere(why === 'taken' ? 'taken' : 'open'); go('title'); },
    });
    // Coming back from the editor on this same device must not be refused by this device's own socket, still closing.
    take.current = true;
    const en = engine.current, v = new Voice(h.voice, () => en.distances(), (id, on) => en.setTalking(id, on), (id) => { const p = mixer.person(circle.current.get(id) ?? en.nameOf(id)); return { mute: p.mute, gain: p.vol * level('voice') * (dressingRef.current ? DRESSING_VOICE : 1) }; });
    // The sound switch is saved on this device: a player who left it off comes back to silence.
    if (mixer.get().off) { v.setEar(false); setDeaf(true); }
    const unmix = mixer.subscribe(() => v.volumes());
    void friends.reload();
    hall.current = h; voice.current = v;
    // A link to somebody's room: «#room=<id>» or «#room=<id>:<key>». Followed once, when the bar is entered.
    // Rooms are hidden for now; uncomment to bring the invite links back (the phone app in Phone.tsx goes with them).
    // const invite = /^#room=([0-9a-f-]{36})(?::([\w-]{1,80}))?$/.exec(location.hash);
    // if (invite) { h.go(invite[1], invite[2]); history.replaceState(null, '', location.pathname + location.search); }
    // A player who allowed the microphone while creating the hero gets the voice on when entering; the permission is already given, so no prompt appears.
    let want = false; try { want = localStorage.getItem('bb-mic') === '1'; } catch { /* private mode */ }
    if (want) void v.start().then(() => setMic(true), () => undefined);
    return () => { unmix(); v.close(); setMic(false); setEar(!mixer.get().off); h.leave(); setLink('on'); jukebox.stop(); setMachine(null); setLine(null); };
  }, [inHall]);
  /** Paid ads change on their own during the day. */
  useEffect(() => { const t = setInterval(() => void adStore.current().then((l) => { setAds((old) => { if (JSON.stringify(old) !== JSON.stringify(l)) engine.current?.setAds(l); return l; }); }), 300000); return () => clearInterval(t); }, []);
  useEffect(() => engine.current?.guide(open || rival || inGame ? null : goal), [goal, open, rival, inGame]);
  useEffect(() => muffle(hud?.out ?? false), [hud?.out]);
  /** The microphone button. Switching on asks the browser; a refusal opens the gate with what to do, and the player can keep listening. */
  const toggleMic = async () => {
    const v = voice.current;
    if (!v) return;
    if (v.on) { v.stop(); setMic(false); return; }
    setMicGate((g) => g && { ...g, busy: true });
    const bad = await askMic();
    if (bad) return setMicGate({ problem: bad, busy: false });
    setMicGate(null);
    try { await v.start(); say('Мікрофон увімкнено. Вас чують люди поруч'); } catch (e) { say((e as Error).message); }
    setMic(v.on);
  };
  /** The speaker button: everything that is heard. Off silences other players' voices and the music; on brings back what it paused. */
  const toggleSound = () => {
    const next = !ear;
    setEar(next); voice.current?.setEar(next); setDeaf(!next); mixer.set({ off: !next });
    if (!next && (music || jukebox.playing)) { musicPaused.current = true; toggleMusic(); }
    else if (next && musicPaused.current) { musicPaused.current = false; toggleMusic(); }
    say(next ? 'Звук увімкнено' : 'Звук вимкнено: ви не чуєте інших і музику');
  };
  /** What the game screens use: the voice keys and the faces of the players. Match and table ids are the hall's own ids; somebody in another hall is simply not found. */
  const mixName = (id: string, name: string) => (engine.current?.distances().has(id) ? engine.current.nameOf(id) : name);
  const gameLink: GameLink = {
    me: { name: profile?.nick ?? look.name, look }, mic, ear, covered: !!micGate,
    onMic: () => void toggleMic(), onEar: toggleSound,
    person: (id, name) => {
      const d = engine.current?.distances().get(id), p = mix.people[mixName(id, name).toLowerCase()];
      return { reach: circle.current.has(id) || (d !== undefined && d < EARSHOT) ? 'near' : d === undefined ? 'away' : 'far', vol: p?.vol ?? 1, mute: !!p?.mute, look: engine.current?.lookOf(id) };
    },
    onVol: (id, name, vol) => mixer.setPerson(mixName(id, name), { vol }),
    onMute: (id, name, on) => personMute(id, mixName(id, name), on),
  };
  /** Tell the hall whether this player can be heard and can hear: it shows on the name tag. */
  useEffect(() => { hall.current?.av(mic, ear); }, [mic, ear, playing]);
  /** While the microphone is on, what the player says is written down by the browser and shown under their name tag. */
  useEffect(() => {
    if (!mic || !playing || !Listener.available) return;
    let sentAt = 0, last = '';
    const l = new Listener((text, final) => {
      engine.current?.say(ME, text, final);
      // Words come many times a second; the hall hears of them at most 3 times a second, and always of the last ones.
      const now = performance.now();
      if (text === last && !final) return;
      if (final || now - sentAt > 330) { sentAt = now; last = text; hall.current?.say(text, final); }
    }, (why) => say(why === 'audio-capture' ? 'Субтитри: мікрофон зайнятий іншою програмою' : why === 'network' ? 'Субтитри: немає зв’язку зі службою розпізнавання' : 'Субтитри не працюють у цьому браузері'));
    l.start(); return () => l.stop();
  }, [mic, playing]);
  const openChat = () => { setChatOpen(true); setUnread(0); setCalled(false); };
  const gestures = () => engine.current?.gestures(innerWidth / 2, innerHeight / 2);
  const keyRef = useRef<(code: string) => void>(() => undefined);
  keyRef.current = (code) => { if (!playing || open || rival || office || inGame || welcome) return; if (code === 'KeyQ') { if (menu) setMenu(null); else gestures(); } else if (code === 'KeyE') { if (!menu && !inCity) engine.current?.act(); } else if (code === 'KeyC') setFirst((v) => !v); else if (code === 'KeyV') void toggleMic(); else if (code === 'KeyH') setBare((b) => !b); else if (code === 'KeyI') setOpen({ type: 'inventory' }); };
  useEffect(() => { const f = (e: KeyboardEvent) => { if (!e.repeat && !e.metaKey && !e.ctrlKey && !(e.target as HTMLElement).closest?.('input,textarea,select')) keyRef.current(e.code); }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, []);
  useEffect(() => { if (line?.you === 'asking') { ding(); say('Ваша черга на караоке! Натисніть «Почати» за 10 секунд'); setOpen((o) => o ?? ({ type: 'karaoke' } as Open)); } }, [line?.you]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggleMusic = () => { if (jukebox.now) { setMusic(false); return jukebox.toggle(); } setMusic(!music); setMusicOn(!music); };
  const order = (n: number) => { setOrdering(n); setOrderError(''); void store.orderSong(n).then((p) => { setProfile(p); ding(); if (jukebox.muted) jukebox.toggle(); }, (e: Error) => setOrderError(e.message)).finally(() => setOrdering(null)); };
  /** The song was sung well enough: said with the end of the turn, which the server pays only if the hall heard the song. */
  const sungWell = useRef(false);
  const move = (m: LineMove, song?: string) => { setLineError(''); setLineBusy(true); hall.current?.line(m, song, m === 'done' && sungWell.current); if (m !== 'confirm') sungWell.current = false; setTimeout(() => setLineBusy(false), 400); };
  useEffect(() => jukebox.subscribe(() => { if (jukebox.now) setMusicOn(jukebox.playing); }), []);
  useEffect(() => () => jukebox.dispose(), []);
  // The title screen is the bar on a busy night.
  // Only the barman works in the bar: no computer guests, not even on the title screen. Strangers ride the bus (src/scene/busride.ts).
  useEffect(() => { if (ready) engine.current?.simulate(null, screen === 'title' ? 0 : null); }, [ready, screen]);
  // The wardrobe opened from the bar keeps the hero on the spot they stood on.
  const go = (next: typeof screen) => { setMenu(null); setOpen(null); setScreen(next); engine.current?.setMode(next === 'quick' ? 'edit' : next, screen === 'play' && next === 'edit'); };
  /** The character editor, from the HUD or from the mirror in the WC. */
  const dress = () => { setEditFrom('play'); go('edit'); setMyStats(null); const nick = profile?.nick; if (nick) void store.playerCard({ nick }).then((c) => setMyStats(c.stats), () => setMyStats(undefined)); else setMyStats(undefined); };
  dressRef.current = dress;

  /** Goes into the bar as the hero on the badge. The microphone is not needed: without it the player listens, and is asked when they try to talk. */
  const enterBar = async () => {
    const en = engine.current, p = profile;
    if (!en || !p?.appearance || !p.nick || entering) return;
    // A hero made before these questions existed has no hobbies, character, age or city: ask them first.
    const gap = firstGap(passport);
    if (gap !== LAST) { setFirstStep(gap); go('quick'); return; }
    setEntering(true); setStartError('');
    // Already in the bar on another device: ask first. A second press takes control here.
    if (!elsewhere && await elsewhereNow()) { setElsewhere('open'); setEntering(false); return; }
    take.current = !!elsewhere; setElsewhere(null);
    try { localStorage.setItem('bb-played', '1'); } catch { /* ignore */ }
    en.startInside(p.last_spot); setScreen('play');
    const g = readGuide(); if (g.length) setLearned(g);
    if (!p.welcomed && p.adult) { setLearned(['enter']); setWelcome('walk'); en.welcomeAt(() => { en.barmanTalks(true); setWelcome('lore'); }); }
    setEntering(false);
  };
  /** Leaves this device's hero. Starting over as a guest drops the cookie; the page reloads into a clean start. */
  const leave = async (force: boolean) => { try { await logout(force); location.reload(); } catch { setStartError('Не вдалося вийти. Спробуй ще раз.'); } };
  const finishWelcome = () => { engine.current?.unlock(); setWelcome(null); learn(ALL_GOALS); void store.finishWelcome().then((p) => setProfile((old) => old && { ...old, welcomed: p.welcomed }), () => undefined); };
  const change = (a: Appearance) => { if (JSON.stringify({ ...a, name: '' }) !== JSON.stringify({ ...look, name: '' })) engine.current?.setAppearance(a); setLook(a); };
  const done = async () => {
    const socials = details.socials.filter((link) => link.url.trim());
    if (socials.some((link) => !isSafeSocialUrl(link.url))) return say('Додай безпечні HTTPS-посилання або прибери незавершене посилання.');
    const normalizedSocials = socials.map((link) => ({ ...link, url: new URL(link.url).href }));
    if (normalizedSocials.some((link) => !isSafeSocialUrl(link.url))) return say('Посилання задовге. Скороти його й спробуй ще раз.');
    const savedDetails = { ...details, socials: normalizedSocials };
    if (look.name !== profile?.nick && !(await run(() => store.setNick(look.name)))) return;
    setDetails(savedDetails);
    const bare = !savedDetails.bio.trim() && !savedDetails.hobbies.length && !savedDetails.goals.length && !savedDetails.socials.length;
    // Signing up asks for 18+ only. Details and passport are saved from the editor, once they are filled in.
    if (!(screen === 'quick' && bare) && !(await run(() => store.saveProfileDetails(savedDetails)))) return;
    if (screen === 'quick') {
      // The passport (age 18 or more) is the confirmation: the server marks the player as an adult when it saves it.
      if (!passportReady(passport)) return say('Щоб зайти, потрібен вік: у бар пускають з 18 років.');
      if (!(await run(() => store.savePassport(passport)))) return;
    } else if (passport.age !== profile?.age || passport.city !== profile?.city || passport.trait !== profile?.trait) {
      if (!passportReady(passport)) return say('Щоб зберегти паспорт, потрібен вік від 18 років.');
      if (!(await run(() => store.savePassport(passport)))) return;
    }
    const a = look;
    setLook(a); engine.current?.setAppearance(a);
    const fresh = !profile?.appearance || !profile.welcomed;
    if (fresh) learn(['enter']);
    go('play');
    hall.current?.look(a); void run(() => store.saveAppearance(a));
    // The hero walks in by himself; the barman is waiting.
    if (fresh) { setWelcome('walk'); engine.current?.walkIn(() => engine.current?.welcomeAt(() => { engine.current?.barmanTalks(true); setWelcome('lore'); })); }
  };
  // Glasses pile up while others drink, so the count is asked again now and then, and after every change of the wallet.
  useEffect(() => {
    if (screen !== 'play' || !ready) return;
    const ask = () => void store.house().then((h) => engine.current?.setDirty(h.dirty), () => undefined), t = setInterval(ask, 20000);
    ask(); return () => clearInterval(t);
  }, [screen, ready, profile?.wallet]);
  const close = useCallback(() => { setOpen((o) => { if (o?.type === 'work') queueMicrotask(() => engine.current?.endWork()); return null; }); engine.current?.stopPlaying(); }, []);
  /** Uses one thing from the inventory. The server checks that the player has it; the needs change here. */
  const useCarried = useCallback((c: Carried) => {
    if (c.kind === 'cigarettes' || c.kind === 'smoke') { close(); light(c.id === 'heat-sticks' ? 'stick' : c.id === 'vape-liquid' ? 'vape' : 'cig'); return; }
    // A device is smoked with its refill; a lighter becomes the one used.
    if (c.kind === 'gear') {
      if (c.id === 'heater' || c.id === 'vape') { close(); light(c.id === 'heater' ? 'stick' : 'vape'); return; }
      if (isLighter(c.id)) { pick(c.id); ding(); say(`Підпалюю: ${c.name}`); return; }
    }
    const job = c.kind === 'stock' ? () => store.use(c.id as 'snack' | 'coffee') : c.kind === 'bag' ? () => store.useBag(c.id) : null;
    if (job) void run(job).then((p) => { if (p) { engine.current?.feed(c.gives ?? {}); ding(); say(`${c.name}: ${c.note}`); } });
  }, [run, say, close, light, pick]);

  /** One glass for each person at the table, bought one by one so the server charges every glass. */
  const buyRound = async (c: Beverage, n: number) => {
    for (let i = 0; i < n; i++) if (!(await run(() => store.buy(c.id)))) { if (i) engine.current?.round(c); return; }
    track.buy(c.id); ding(); setOpen(null);
    const by = engine.current?.prepare(c, () => engine.current?.round(c));
    say(by ? `${by} готує: ${n} × ${c.name}` : `Раунд для компанії: ${n} × ${c.name}`);
  };
  /** A secret cocktail goes into the bag: stars and one find from Задзеркалля, judged by the server. */
  const brewSecret = async (sc: Secret) => {
    if (!(await run(() => store.brew(sc.id)))) return;
    ding(); say(`${sc.name} у сумці`);
  };
  const buyDrink = async (c: Beverage) => {
    const target = open;
    // A player behind the counter makes it: the order joins their line and is paid when served.
    if (target?.type === 'order' && engine.current?.playerBehindBar() && hall.current?.order(c.id)) { setOpen(null); setTicket((t) => t ?? { state: 'wait', drink: c.id }); return; }
    if (!(await run(() => store.buy(c.id)))) return;
    track.buy(c.id);
    ding(); setOpen(null);
    if (target?.type === 'treat') return engine.current?.treat(target.simId, c);
    const by = engine.current?.prepare(c, () => engine.current?.drink(c));
    if (by) say(`${by} готує: ${c.name}`);
  };
  /** What the server says about the bar's line. */
  const barNews = useRef<(e: BarEvent) => void>(() => undefined);
  barNews.current = (e) => {
    const seen = barSeen.current;
    if (e.t === 'reset') { seen.line = 0; seen.waiting = false; setBarLine([]); setTicket(null); setMixing({ busy: false, attempt: 0, note: '' }); if (e.back && seen.working) hall.current?.tend(true); }
    else if (e.t === 'bq') { if (e.orders.length > seen.line) ding(); seen.line = e.orders.length; setBarLine(e.orders); }
    else if (e.t === 'bs') {
      setMixing((m) => ({ busy: false, attempt: m.attempt + (e.state === 'redo' ? 1 : 0), note: e.state === 'redo' ? 'Рецепт не той. Змішайте ще раз' : e.state === 'gone' ? 'Гість уже не чекає' : e.state === 'no' ? 'Гість не зміг заплатити' : '' }));
      if (e.state === 'ok') { ding(); say(e.pay > 0 ? `Подано: ${e.name} · +${e.pay} ₴` : `Подано: ${e.name}`); engine.current?.serveMixed(); if (e.pay > 0) { track.earn(e.pay); reload(); } }
    } else {
      const c = MENU.find((d) => d.id === e.drink);
      if (!c) return;
      if (e.state === 'wait') { seen.waiting = true; setTicket(e); return; }
      if (e.state === 'no' && e.error === 'one_order') return say(refusal(e.error));
      const waited = seen.waiting;
      seen.waiting = false; setTicket(null);
      if (e.state === 'no') return say(refusal(e.error ?? ''));
      if (e.state === 'served') { track.buy(c.id); ding(); reload(); engine.current?.drink(c); say(`Готово: ${c.name}`); return; }
      // Nobody could take it: bought the usual way.
      void run(() => store.buy(c.id)).then((p) => { if (!p) return; track.buy(c.id); ding(); if (waited) say(`${c.name}: налито без черги`); const by = engine.current?.prepare(c, () => engine.current?.drink(c)); if (by && !waited) say(`${by} готує: ${c.name}`); });
    }
  };
  useEffect(() => { const f = (e: Event) => barNews.current((e as CustomEvent<BarEvent>).detail); addEventListener('bb-bar', f); return () => removeEventListener('bb-bar', f); }, []);
  // The beer pump: broken or not, who mended it, and the pay for those who carried a part.
  const [pump, setPump] = useState<PumpView | null>(null), [pumpBusy, setPumpBusy] = useState(false);
  useEffect(() => {
    let was = false;
    const f = (e: Event) => {
      const d = (e as CustomEvent<PumpEvent>).detail;
      if (d.t === 'reset') { was = false; setPump(null); setPumpBusy(false); return; }
      if (d.t === 'pw') { if (d.pay > 0) { ding(); track.earn(d.pay); say(`Насос працює · +${d.pay} ₴`); reload(); } return; }
      setPumpBusy(false); setPump(d.view.broken ? d.view : null);
      if (d.end === 'fixed') say(`Насос працює. Полагодили: ${(d.names ?? []).join(', ')}`);
      else if (d.end === 'self') say('Бармен полагодив насос');
      else if (d.end === 'failed') say('Час вийшов. Деталі лишились унизу');
      else if (d.view.broken && !was) say('Зламався насос. Пива немає');
      was = d.view.broken;
    };
    addEventListener('bb-pump', f); return () => removeEventListener('bb-pump', f);
  }, [say, reload]);

  // Until the raid lobby exists, a raid is started from the console: dispatchEvent(new CustomEvent('bb-raid-ask', { detail: 'solo' })); 'main' comes back.
  useEffect(() => {
    const f = (e: Event) => { const d = (e as CustomEvent<string>).detail; if (d === 'solo') hall.current?.raid('solo'); else if (d === 'main') hall.current?.go('main'); };
    addEventListener('bb-raid-ask', f); return () => removeEventListener('bb-raid-ask', f);
  }, []);
  // A word on a pick-up in a raid: a full pack, or what a crate held.
  useEffect(() => {
    const f = (e: Event) => {
      const n = (e as CustomEvent<RaidNote>).detail, name = (k?: string) => (k ? RAID_ITEM_NAMES[k] ?? k : '');
      if (n.what === 'full') say(`${name(n.kind)}: більше не вмістити`);
      else say(`Ящик: уламки +${n.scrap ?? 0}${n.extra ? `, ${name(n.extra).toLowerCase()}` : ''}`);
    };
    addEventListener('bb-raid-note', f); return () => removeEventListener('bb-raid-note', f);
  }, [say]);
  // The raid's panel: the body as the server last said it, and how the raid ended (the card; the pay lands in the wallet).
  const [raidEyes, setRaidEyes] = useState(() => { try { return localStorage.getItem('bb-raid-eyes') === '1'; } catch { return false; } });
  useEffect(() => { const f = (e: Event) => setRaidEyes((e as CustomEvent<boolean>).detail); addEventListener('bb-raid-eyes', f); return () => removeEventListener('bb-raid-eyes', f); }, []);
  const [raidSeed, setRaidSeed] = useState<number | null>(null), [raidFeed, setRaidFeed] = useState<FeedItem[]>([]), [raidView, setRaidView] = useState<RaidView | null>(null), [raidEnd, setRaidEnd] = useState<RaidResultView | null>(null);
  // The raid lobby: the team and the queue as the server last said it (null while raids are off), and whether the sheet is open.
  // A round match in the mirror bar: the phase the server last said, the device, when the abilities are ready again, and the role asked for.
  const [roundOn, setRoundOn] = useState(false), [phase, setPhase] = useState<(RoundPhaseMsg & { until: number }) | null>(null), [device, setDevice] = useState<RoundView['device']>(null), [readyAt, setReadyAt] = useState<[number, number]>([0, 0]), [role, setRole] = useState<RoleId | null>(null), [swap, setSwap] = useState(false), [roundEnd, setRoundEnd] = useState<RoundResultView | null>(null), [roundStats, setRoundStats] = useState<PlayerStats | null>(null);
  useEffect(() => {
    const on = (e: Event) => { const d = (e as CustomEvent<boolean>).detail; setRoundOn(d); if (!d) { setPhase(null); setDevice(null); setReadyAt([0, 0]); } };
    const ph = (e: Event) => { const m = (e as CustomEvent<RoundPhaseMsg>).detail; setPhase((o) => { if (o && o.you !== m.you) { setSwap(true); raidSound('swap'); setTimeout(() => setSwap(false), 2500); } if (m.win && !o?.win) raidSound(m.win.you ? 'won' : 'lost'); return { ...m, until: Date.now() + m.left }; }); if (m.phase === 'prep') setDevice(null); };
    const site = (e: Event) => {
      const m = (e as CustomEvent<RoundSiteMsg>).detail;
      raidSound(m.state === 'planting' || m.state === 'defusing' ? 'plant' : m.state === 'planted' ? 'planted' : m.state === 'defused' ? 'defused' : 'boom', m.state === 'stopped' ? 0 : 1);
      setDevice((o) => m.state === 'planting' ? { state: 'planting' } : m.state === 'planted' ? { state: 'planted', until: Date.now() + (m.left ?? 0) } : m.state === 'defusing' ? { state: 'defusing', until: o?.until } : m.state === 'stopped' ? (o?.state === 'defusing' ? { state: 'planted', until: o.until } : null) : null);
    };
    const fx = (e: Event) => { const m = (e as CustomEvent<RoundEffectMsg & { mine: boolean }>).detail; if (m.mine) raidSound('ability'); if (m.mine && m.ready) setReadyAt((r) => (m.slot === 0 ? [Date.now() + m.ready!, r[1]] : [r[0], Date.now() + m.ready!])); };
    const ro = (e: Event) => setRole(((e as CustomEvent<string | null>).detail as RoleId | null) ?? null);
    addEventListener('bb-round', on); addEventListener('bb-round-phase', ph); addEventListener('bb-round-site', site); addEventListener('bb-round-effect', fx); addEventListener('bb-round-role', ro);
    return () => { removeEventListener('bb-round', on); removeEventListener('bb-round-phase', ph); removeEventListener('bb-round-site', site); removeEventListener('bb-round-effect', fx); removeEventListener('bb-round-role', ro); };
  }, []);
  const [lobby, setLobby] = useState<LobbyView | null>(null), [lobbyOpen, setLobbyOpen] = useState(false), [atRaidDoor, setAtRaidDoor] = useState(false), [legend, setLegend] = useState<string | null>(null);
  useEffect(() => { const on = (e: Event) => setLegend((e as CustomEvent<string | null>).detail); addEventListener('bb-hall-near', on); return () => removeEventListener('bb-hall-near', on); }, []);
  useEffect(() => { const on = (e: Event) => setAtRaidDoor((e as CustomEvent<boolean>).detail); addEventListener('bb-raid-door', on); return () => removeEventListener('bb-raid-door', on); }, []);
  // The workbench: asked for when the lobby opens; the server decides every purchase.
  const [bench, setBench] = useState<{ scrap: number; gear: RaidGear } | null>(null), [benchBusy, setBenchBusy] = useState<BenchItem | null>(null), [benchErr, setBenchErr] = useState<string | null>(null);
  // A round lobby needs the counters that open the roles, and the role saved last time.
  useEffect(() => {
    if (!lobbyOpen || !lobby?.round || roundStats || !profile?.nick) return;
    void store.playerCard({ nick: profile.nick }).then((c) => setRoundStats(c.stats), () => undefined);
    hall.current?.raid('roles');
  }, [lobbyOpen, lobby?.round, roundStats, profile?.nick]);
  useEffect(() => { if (lobbyOpen) store.raidBench().then(async (r) => setBench({ scrap: r.scrap, gear: await gearOf(r.gear) }), () => setBenchErr('Верстат недоступний')); }, [lobbyOpen]);
  const buyBench = (item: BenchItem, level: number) => {
    setBenchBusy(item); setBenchErr(null);
    store.raidUpgrade(item, level).then(async (r) => setBench({ scrap: r.scrap, gear: await gearOf(r.gear) }), (e: Error) => setBenchErr(/no_scrap/.test(e.message) ? 'Не вистачає уламків' : 'Не вдалося покращити')).finally(() => setBenchBusy(null));
  };
  useEffect(() => {
    const f = (e: Event) => {
      const n = (e as CustomEvent<RaidLobbyMsg>).detail;
      if (!n.on) return setLobby(null);
      setLobby((o) => ({ round: !!n.round, you: n.you, team: n.team, invite: n.invite, near: n.near ?? (n.team ? o?.near ?? null : null), note: n.note ?? null, until: Date.now() + (n.team?.wait ?? 0) }));
    };
    addEventListener('bb-raid-team', f); return () => removeEventListener('bb-raid-team', f);
  }, []);
  useEffect(() => { if (!lobby?.note) return; const t = setTimeout(() => setLobby((o) => (o ? { ...o, note: null } : o)), 4000); return () => clearTimeout(t); }, [lobby?.note]);
  useEffect(() => {
    const snap = (e: Event) => {
      const n = (e as CustomEvent<RaidSnap>).detail;
      setRaidView({ alive: n.alive, hp: n.hp, left: n.left, scrap: n.scrap, kills: n.kills, x: n.x, z: n.z, armor: n.armor, mates: n.mates, weapon: n.w, mag: n.mag, size: n.size, reserve: n.reserve, medkits: n.medkits, bombs: n.bombs, shotgun: n.has.shotgun, reloading: n.reloading, healing: n.healing, out: n.out, exit: n.exit });
    };
    const end = (e: Event) => {
      const d = (e as CustomEvent<RaidEnd>).detail, pay = d.pay ?? 0;
      setRaidView(null); setRaidFeed([]); setRaidSeed(null);
      if (d.why === 'match_win' || d.why === 'match_loss') {
        setRoundEnd({ won: d.why === 'match_win', pay, score: d.score ?? [0, 0], mine: d.mine, rounds: d.rounds ?? 0, kills: d.kills ?? 0 });
        if (d.why === 'match_win' && pay > 0) { ding(); track.earn(pay); reload(); }
        return;
      }
      setRaidEnd(d as RaidResultView);
      if (d.why === 'exit' && pay > 0) { ding(); track.earn(pay); reload(); }
    };
    // A hall without a raid: whatever the panel last showed is stale (the bar was entered by another way than the end of a raid).
    const off = () => { setRaidView(null); setRaidFeed([]); setRaidSeed(null); };
    const feed = (e: Event) => {
      const f = (e as CustomEvent<RaidFeedMsg>).detail;
      setRaidFeed((l) => [...l, { id: f.id, killer: f.killer, victim: f.victim, by: f.by, you: f.you }].slice(-4));
      setTimeout(() => setRaidFeed((l) => l.filter((x) => x.id !== f.id)), 6000);
    };
    addEventListener('bb-raid-snap', snap); addEventListener('bb-raid-end', end); addEventListener('bb-raid-off', off); addEventListener('bb-raid-feed', feed); const seed = (e: Event) => setRaidSeed((e as CustomEvent<number>).detail); addEventListener('bb-raid-seed', seed);
    return () => { removeEventListener('bb-raid-snap', snap); removeEventListener('bb-raid-end', end); removeEventListener('bb-raid-off', off); removeEventListener('bb-raid-feed', feed); removeEventListener('bb-raid-seed', seed); };
  }, [reload]);

  return (
    <GameContext value={gameLink}>
    <main className="relative h-dvh w-screen overflow-hidden">
      {ready && <Suspense fallback={null}><TvLayer /></Suspense>}
      <div ref={mount} className="absolute inset-0" />
      {ready && screen === 'title' && <Start inviter={inviter} badge={profile?.appearance && profile.nick ? { incomplete: firstGap(passport) !== LAST, look: { ...profile.appearance, name: profile.nick }, nick: profile.nick, aura: profile.aura, saved: !!email || profile.tg_id != null, passport, telegram: profile.tg_username ?? null } : null} busy={entering} error={startError || tgIn.error} elsewhere={elsewhere} onEnter={() => void enterBar()} onCreate={() => go('quick')} onNewGuest={() => void leave(true)} onSignIn={() => setSignin(true)} telegram={tgOn ? { href: tgIn.href, waiting: tgIn.waiting, onOpen: () => { setStartError(''); tgIn.open(); } } : undefined} onSave={() => setSaving(true)} onLogout={() => void leave(false)} />}
      {ready && screen === 'quick' && <Suspense fallback={null}><Onboard guessCity={store.myCity} loadMap={store.playerMap} step={firstStep} look={look} owned={profile?.owned ?? []} wallet={profile?.wallet ?? 1000} ownNick={profile?.nick ?? null} details={details} passport={passport} busy={busy} email={email} onEmail={setEmail} telegram={tgRow} onChange={change} onDetails={setDetails} onPassport={setPassport} onBuy={(item) => void run(() => store.buyWear(item)).then((p) => p && ding())} onSheet={(f) => engine.current?.setSheet(f)} onDone={() => void done()} /></Suspense>}
      {welcome && welcome !== 'walk' && <Welcome look={look} passport={passport} details={details} beat={welcome} drinking={sipping} onDrink={() => { engine.current?.barmanTalks(false); setSipping(true); engine.current?.welcomeDrink(COCKTAILS[0]); setTimeout(() => setSipping(false), 3500); }} onDone={finishWelcome} />}
      {ready && screen === 'edit' && profile && <Suspense fallback={null}><Editor look={look} profile={profile} details={details} passport={passport} onPassport={setPassport} onDetailsChange={setDetails} busy={busy} onBuy={(item) => void run(() => store.buyWear(item)).then((p) => p && ding())} onChange={change} onDone={() => (editFrom === 'quick' ? go('quick') : void done())} doneLabel={editFrom === 'quick' ? 'Готово' : 'Зберегти'} stats={myStats} onAccount={() => setSaving(true)} onBack={() => { if (editFrom === 'play' && profile.appearance) { const a = { ...profile.appearance, name: profile.nick ?? look.name }; setLook(a); setDetails(profile); engine.current?.setAppearance(a); } go(editFrom); }} /></Suspense>}
      {ready && !agreed && screen !== 'title' && <Rules onAccept={() => { saveRules(); setAgreed(true); }} />}
      {goal && !open && !inGame && !bare && !office && !inCity && <Guide goal={goal} onSkip={() => learn(ALL_GOALS)} />}
      {playing && !bare && !office && !inCity && open?.type !== 'piano' && hud && profile && (
        <Hud hud={hud} profile={profile} look={look} music={music} calm={goal === 'enter'} canTime={isAdmin || TEST} mic={mic} onMic={() => void toggleMic()} onGestures={gestures} onAdmin={isAdmin ? () => { setOpen(null); setBackRoom('office'); engine.current?.enterOffice(); } : undefined} unread={unread} called={called} onChat={() => (chatOpen ? setChatOpen(false) : openChat())} onBag={() => setOpen({ type: 'inventory' })}
          onMusic={toggleMusic} ear={ear} onSound={toggleSound} onAds={() => setOpen({ type: 'bid', slot: 1 })} onJukebox={() => setOpen({ type: 'music' })} onTime={(ms) => engine.current?.setTime(ms)} friends={friends}
          first={first} onView={() => setFirst((v) => !v)} phone={phone} onPhone={setPhone} onEdit={dress} onInvite={() => setInviting(true)} onRoom={() => setOpen({ type: 'myroom' })} onWallet={() => setWalletOpen(true)} onWish={(n) => { setMenu(null); engine.current?.wish(n); }} onTurn={(d) => engine.current?.turn(d)} onZoom={(k) => engine.current?.zoom(k)}
          onUse={(s) => void run(() => store.use(s)).then((p) => p && engine.current?.feed(STOCK_EFFECT[s === 'coffee' ? 'coffee' : 'snack']))} />
      )}
      {playing && !bare && !office && !inCity && chatOpen && <Chat lines={chatLines} me={profile?.nick ?? ''} names={[...new Set(chatLines.filter((l) => l.kind !== 'sys').map((l) => l.from))]} onSend={(t) => hall.current?.chat(t)} onClose={() => setChatOpen(false)} />}
      {playing && !bare && !office && !inCity && currentRoom && <RoomStatus currentRoom={currentRoom} onOpenNav={() => setShowRoomNav(true)} />}
      {!inCity && showRoomNav && (
        <RoomNav
          currentRoom={currentRoom}
          onRoomSelect={(room) => {
            void engine.current?.getRoomManager().enterRoom(room);
            setShowRoomNav(false);
          }}
          onClose={() => setShowRoomNav(false)}
        />
      )}
      {playing && !bare && !office && !open && !rival && !inGame && !inCity && TOUCH && <Stick onMove={(x, y) => { if (engine.current) engine.current.stick = { x, y }; }} />}
      {inCity && playing && <Suspense fallback={null}><CityRideHud ride={() => engine.current?.city?.view ?? null} onGoal={(at) => engine.current?.city?.setGoal(at)} onDash={(on) => { if (engine.current) engine.current.dashHeld = on; }} onUse={() => engine.current?.city?.use()} onLift={(way) => { if (engine.current) engine.current.lift = way; }} coinsNear={(reach) => engine.current?.city?.coinsNear(reach) ?? []} onSkip={() => engine.current?.city?.skipIntro()} boosts={cityBoosts} loading={cityRideState?.loading ?? true} failedTiles={cityRideState?.failedTiles ?? []} atBoundary={cityRideState?.atBoundary ?? false} touch={TOUCH} onExit={() => engine.current?.exitCity()} onRetry={(tz, tx) => engine.current?.retryTile(tz, tx)} onStick={(x, y) => { if (engine.current) engine.current.stick = { x, y }; }} /></Suspense>}
      {playing && TEST && engine.current && <TestPanel engine={engine.current} />}
      {playing && !inCity && hud?.cig && <SmokeBar cig={hud.cig} pack={profile?.cigarettes} onDraw={(on) => engine.current?.draw(on)} onTap={() => engine.current?.tapAsh()} onAim={(on) => engine.current?.aimButt(on)} onPutAway={() => engine.current?.putAway()}
        onTake={takeCig} onLighter={() => engine.current?.takeLighter()} onStrike={() => engine.current?.strike()} keys={!open && !menu && !chatOpen && !walletOpen && !inviting} />}
      {playing && !inCity && !welcome && !hud?.cig && !hud?.glass && hud?.counter && !open && !menu && <Bell counter={hud.counter} onRing={() => { counterBell(); engine.current?.ringBell(); }} />}
      {playing && !inCity && !welcome && hud?.glass && <DrinkBar glass={hud.glass} onSip={() => engine.current?.sip()} onPut={() => engine.current?.putGlass()} keys={!open && !menu && !chatOpen && !walletOpen && !inviting} />}
      {playing && !inCity && !open && !rival && !office && <button className="hud-eye" aria-pressed={bare} aria-label={bare ? 'Показати інтерфейс (H)' : 'Сховати інтерфейс (H)'} title="H" onClick={() => setBare((b) => !b)}><Poly name="eye" size={24} /></button>}
      {open?.type === 'staff' && <Suspense fallback={null}><StaffDoor onClose={close} onIn={() => { setOpen(null); setIsAdmin(true); setBackRoom('office'); engine.current?.enterOffice(); }} /></Suspense>}
      {backRoom === 'guard' && <Suspense fallback={null}><Cameras onView={(i) => engine.current?.watchCamera(i)} onPreview={(i, el) => engine.current?.cameraPreview(i, el)} onWall={(open) => { if (engine.current) engine.current.onWallScreen = open; }} onExit={() => { setBackRoom(null); engine.current?.leaveOffice(); }} /></Suspense>}
      {open?.type === 'tv' && <Suspense fallback={null}><Telly onClose={close} /></Suspense>}
      {backRoom === 'office' && <Suspense fallback={null}><AdminRoom onExit={() => { setBackRoom(null); setIsAdmin(false); engine.current?.leaveOffice(); }} /></Suspense>}
      {playing && hint && !menu && !open && !rival && !office && !inGame && !bare && !walletOpen && !inviting && !inCity && <Hint text={hint} touch={TOUCH} onAct={() => engine.current?.act()} />}
      {menu && playing && <Wheel key={menu.title + menu.x} menu={menu} onClose={() => setMenu(null)} />}
      {profile && open && (open.type === 'order' || open.type === 'treat') && <Suspense fallback={null}><DrinkMenu title={open.type === 'treat' ? 'Чим пригостити?' : 'Меню бару'} profile={profile} busy={busy} dry={!!pump} guests={open.type === 'order' ? engine.current?.nearbyGuests() ?? 0 : 0} onBuy={(c) => void buyDrink(c)} onRound={(c, n) => void buyRound(c, n)} onBrew={open.type === 'order' ? (sc) => void brewSecret(sc) : undefined} onClose={close} /></Suspense>}
      {profile && open?.type === 'shop' && <Suspense fallback={null}><Vending profile={profile} busy={busy} onClose={close} onUpgrade={(item, level) => { engine.current?.press(); void run(() => store.upgradeGear(item, level)).then((p) => { if (p) { ding(); track.buy(item); say(`${UPGRADE_NAME[item]}: ${DESIGNS[level]}`); } }); }} onBuy={(cart) => { engine.current?.press(); return run(() => store.buyCart(cart)).then((p) => { if (p) { ding(); for (const id of Object.keys(cart)) track.buy(id); say('У інвентарі') } return !!p; }); }} /></Suspense>}
      {profile && open?.type === 'petfood' && <Suspense fallback={null}><Zoo profile={profile} onClose={close} onBuy={(f) => store.buy(f.id).then((p) => { setProfile(p); ding(); track.buy(f.id); engine.current?.press(); })} /></Suspense>}
      {profile && hud && open?.type === 'medicine' && <Suspense fallback={null}><Pharmacy profile={profile} health={hud.needs.health} busy={busy} onClose={close} onBuy={(cart) => { engine.current?.press(); return run(() => store.buyCart(cart)).then((p) => { if (p) { ding(); for (const id of Object.keys(cart)) track.buy(id); say('Ліки в інвентарі') } return !!p; }); }} /></Suspense>}
      {profile && open?.type === 'inventory' && <Inventory profile={profile} busy={busy} onClose={close} onUse={useCarried} onPhone={() => { close(); setPhone(true); }} />}
      {profile && open?.type === 'atm' && <Suspense fallback={null}><Atm wallet={profile.wallet} nick={profile.nick ?? ''} test={testMoney} onClose={close} onPay={(n) => run(() => store.topUp(n)).then((p) => { if (p) { ding(); track.top(n); engine.current?.press(); } return !!p; })} /></Suspense>}
      {hud && open?.type === 'work' && <Suspense fallback={null}><Shift {...mixing} onClose={close} onShake={() => engine.current?.shake()}
        orders={[...line1.flatMap((o) => { const d = MENU.find((x) => x.id === o.drink); return d ? [{ key: o.id, name: o.name, drink: d }] : []; }), ...hud.orders.map((o) => ({ key: o.simId, name: o.name, drink: o.drink }))]}
        onServe={(o, mix) => {
          if (line1.some((x) => x.id === o.key)) { setMixing((m) => ({ ...m, busy: true, note: '' })); hall.current?.mixed(o.key, mix); return; }
          const npc = hud.orders.find((x) => x.simId === o.key);
          if (!npc?.id) return say('Замовлення ще не дійшло до бару. Зачекайте секунду');
          // The server judges the mix against the order it handed out, and pays.
          engine.current?.serve(npc); hall.current?.serve(npc.id, mix);
          if (!judgeMix(npc.drink, mix)) say('Гість не заплатив: замовляли інше');
        }} /></Suspense>}
      {playing && !bare && !office && !open && !inGame && ticket && (() => { const d = MENU.find((x) => x.id === ticket.drink); return d && <OrderTicket drink={d.name} price={d.price} place={ticket.place} by={ticket.by} onCancel={() => { hall.current?.unorder(); barSeen.current.waiting = false; setTicket(null); say('Замовлення скасовано'); }} />; })()}
      {playing && !bare && !office && !open && !inGame && pump && <PumpTask view={pump} busy={pumpBusy} stacked={!!ticket} onTake={() => { setPumpBusy(true); setTimeout(() => setPumpBusy(false), 3000); hall.current?.pump({ do: 'take' }); }} />}
      {open?.type === 'till' && <Till onClose={close} onWash={() => { close(); engine.current?.washUp(); }} />}
      {profile && open?.type === 'dice' && <Suspense fallback={null}><Dice profile={profile} busy={busy} onClose={close} roll={(n) => run(() => store.dice(n))} /></Suspense>}
      {open?.type === 'dishwash' && <Suspense fallback={null}><Dishwash onClose={() => { close(); engine.current?.finishWash(false); }} onDone={() => { close(); engine.current?.finishWash(true); }} /></Suspense>}
      {open && isSolo(open.type) && <Suspense fallback={null}><Arcade key={open.type} kind={open.type} onClose={close} onPrize={prize} onMenu={() => setOpen({ type: 'menu' })} /></Suspense>}
      {open?.type === 'puzzle' && <Suspense fallback={null}><PuzzleScreen game={open.game} onClose={close} onPrize={prize} onMenu={() => setOpen({ type: 'menu' })} /></Suspense>}
      {open?.type === 'menu' && <GamePicker at={open.at ?? 'machine'} first={open.first} onClose={close} onSolo={(g) => { track.game(g); setOpen({ type: g }); }} onTable={(g) => setOpen({ type: 'table', game: g })} onPuzzle={(g) => { track.game(g); setOpen({ type: 'puzzle', game: g }); }} onParty={(g) => { track.game(g); setOpen(null); party.pick(g); }} />}
      {atTable.phase !== 'idle' && <Suspense fallback={null}><Party state={atTable} look={look} nick={profile?.nick ?? look.name} onOpen={() => party.open(atTable.game)} onSit={(id) => party.sit(id)} onRefresh={() => party.refresh()} onTeam={(t) => party.team(t)} onSet={(id, v) => party.choose(id, v)} onMix={() => party.mix()} onStart={() => party.start()} onAgain={() => party.again()} onMove={(m) => party.move(m)} onClose={quitTable} /></Suspense>}
      {playing && tableCall && atTable.phase === 'idle' && game.phase !== 'play' && <TableCall call={tableCall} onYes={() => party.accept()} onNo={() => party.decline()} />}
      {game.phase !== 'idle' && <Match state={game} me={profile?.nick ?? ''} look={look} puck={puck} onMove={(m) => match.move(m)} onSeek={(g) => match.seek(g)} onAgain={() => game.rival && match.ask(game.game, game.rival.id, game.rival.name)} onClose={quitGame} />}
      {playing && invite && game.phase !== 'play' && <CallCard call={invite} onYes={() => match.accept()} onNo={() => match.decline()} />}
      {watching && !hud?.over && (open?.type !== 'karaoke' || line?.you !== 'singing') && engine.current && <Watch song={watching} name={engine.current.nameOf(watching.id)} tv={(c) => engine.current?.tv(c) ?? null} intro={(c) => engine.current?.intro(c) ?? null} />}
      {open?.type === 'karaoke' && <Suspense fallback={null}><Karaoke onClose={close} stage={(c) => engine.current?.sing(c) ?? null} intro={(c) => engine.current?.intro(c) ?? null} name={profile?.nick || 'Гість'} onWin={() => { engine.current?.applause(); sungWell.current = true; }} onHear={(l) => engine.current?.heard(l)} onShare={(k) => hall.current?.sing(k ? { on: true, ...k } : { on: false, title: '', artist: '', url: '', off: 0, sec: 0 })} voice={{ on: mic, toggle: () => void toggleMic() }} line={line} lineBusy={lineBusy} lineError={lineError} onLine={move} /></Suspense>}
      {open?.type === 'ad' && <AdView ad={ads.find((x) => x.slot === open.slot)!} onClose={close} onBid={() => setOpen({ type: 'bid', slot: open.slot, fresh: true })} />}
      {open?.type === 'bid' && <BidForm fresh={open.fresh} ads={ads} slot={open.slot} onClose={close} say={say} />}
      {onBus !== null && playing && <BusRide {...onBus} onLeave={() => engine.current?.leaveBus()} />}
      {lobby && playing && !raidView && (!maze.on || lobby.round) && !open && !inGame && (
        <Suspense fallback={null}>
          {lobby.invite && <RaidInvite from={lobby.invite.nick} onYes={() => { hall.current?.raid('yes'); setLobbyOpen(true); }} onNo={() => hall.current?.raid('no')} />}
          {lobbyOpen
            ? <RaidLobby v={lobby} onAct={(a, to) => hall.current?.raid(a, to)} onClose={() => setLobbyOpen(false)} bench={{ bank: bench, busy: benchBusy, error: benchErr, onBuy: buyBench }} round={lobby.round && roundStats ? { stats: roundStats, role, onRole: (r) => { setRole(r); hall.current?.raid('role', r ?? undefined); } } : undefined} />
            : (atRaidDoor || lobby.team?.queued) ? <RaidDoor queued={!!lobby.team?.queued} until={lobby.until} teams={lobby.team?.teams ?? 0} onOpen={() => { setLobbyOpen(true); }} /> : null}
        </Suspense>)}
      {roundOn && raidView && phase && playing && <Suspense fallback={null}>
        <RoundHud v={{ round: phase.round, phase: phase.phase, you: phase.you, mine: phase.mine, theirs: phase.theirs, alive: phase.alive, until: phase.until, win: phase.win ? { you: phase.win.you, why: phase.win.why } : undefined, over: phase.over, device, hp: raidView.hp, mag: raidView.mag, size: raidView.size, reloading: raidView.reloading, weapon: raidView.weapon, dead: raidView.alive === false, shotgun: raidView.shotgun, role, ready: readyAt, swap, at: { x: raidView.x, z: raidView.z } }}
          onAbility={(s) => engine.current?.raidAbility(s)} onHold={(w) => engine.current?.raidHold(w)} onReload={() => engine.current?.raidAct('reload')} onSwitch={() => engine.current?.raidAct('switch')} />
        <MateBars mates={raidView.mates} /><KillFeed items={raidFeed} /></Suspense>}
      {roundEnd && <Suspense fallback={null}><RoundResult r={roundEnd} onClose={() => setRoundEnd(null)} onAgain={() => { setRoundEnd(null); setLobbyOpen(true); }} /></Suspense>}
      {raidView && !roundOn && playing && <Suspense fallback={null}><RaidHud v={{ ...raidView, eyes: raidEyes }} onAct={(a) => engine.current?.raidAct(a)} onView={() => engine.current?.setRaidEyes(!raidEyes)} onFire={() => engine.current?.raidFire()} /><RaidMap seed={raidSeed} x={raidView.x} z={raidView.z} left={raidView.left} mates={raidView.mates} /><MateBars mates={raidView.mates} /><KillFeed items={raidFeed} /></Suspense>}
      {raidEnd && <Suspense fallback={null}><RaidResult r={raidEnd} onClose={() => setRaidEnd(null)} onAgain={() => { setRaidEnd(null); setLobbyOpen(true); }} /></Suspense>}
      {maze.on && playing && !open && <Suspense fallback={null}><MazeHud {...maze.hud} best={profile?.maze_best ?? 0} onBack={() => engine.current?.leaveMaze()} /></Suspense>}
      {open?.type === 'timetable' && <Suspense fallback={null}><BusSchedule stop={open.stop} onClose={close} /></Suspense>}
      {open?.type === 'table' && <TableGame game={open.game} onClose={close} onComputer={() => { if (open.game === 'dice') { track.game('dice'); setOpen({ type: 'dice' }); } else setOpen({ type: 'vs', game: open.game }); }} onGuests={() => { match.who(); setOpen({ type: 'invite', game: open.game }); }} onLink={() => { track.game(open.game); setOpen(null); match.makeLink(open.game); }} />}
      {open?.type === 'invite' && <PlayerPicker game={open.game} people={online} onRetry={() => match.who()} onBack={() => setOpen({ type: 'table', game: open.game })}
        onInvite={(to) => { track.game(open.game); setOpen(null); match.askMany(open.game, to); }} onAll={() => { track.game(open.game); setOpen(null); match.seek(open.game); }} onLink={() => { track.game(open.game); setOpen(null); match.makeLink(open.game); }} />}
      {open?.type === 'vs' && <VsComputer key={open.game} game={open.game} onClose={close} />}
      {open?.type === 'games' && <Suspense fallback={null}><PlayWith name={open.name} real={open.real} onClose={close}
        onMatch={(g) => { setOpen(null); match.ask(g, open.simId, open.name); }}
        onDuel={(g) => { track.game('duel'); setOpen(null); setInbox([]); setRival({ id: open.simId, name: open.name, real: open.real, pick: g }); }} /></Suspense>}
      {rival && <Duel key={rival.id + (rival.game ?? '')} rival={rival} inbox={inbox} onClose={() => { setRival(null); setInbox([]); }} send={(m) => hall.current?.duel({ ...m, to: rival.id })}
        onWin={(prize) => { engine.current?.feed({ fun: 18, social: 12 }); if (prize > 0) { ding(); track.earn(prize); reload(); } }} />}
      {call && !rival && <Modal title="Виклик на дуель" onClose={() => { hall.current?.duel({ to: call.from, kind: 'no', game: call.game }); setCall(null); }}>
        <p className="mb-4 font-bold">{engine.current?.nameOf(call.from)} пропонує: {DUELS.find(([g]) => g === call.game)![1]}</p>
        <button className="btn btn-primary w-full" onClick={() => { hall.current?.duel({ to: call.from, kind: 'yes', game: call.game }); setInbox([]); setRival({ id: call.from, name: engine.current?.nameOf(call.from) ?? 'Гість', real: true, game: call.game }); setCall(null); }}>Прийняти</button>
      </Modal>}
      {live && hud?.over && !hud.over.done && <Dying fade={hud.over.fade} onSkip={() => engine.current?.skipDeath()} />}
      {live && hud?.over?.done && <Summary cause={hud.over.cause} run={track.get()} onAgain={() => engine.current?.revive()} />}
      {playing && hud && profile && hud.last !== null && open?.type !== 'medicine' && <LastChance seconds={hud.last} profile={profile} busy={busy} onTake={(m) => void run(() => store.buy(m.id)).then((p) => { if (p) { ding(); track.buy(m.id); engine.current?.feed(m.gives); } })} />}
      {walletOpen && profile && <Suspense fallback={null}><Wallet wallet={profile.wallet} nick={look.name} onClose={() => setWalletOpen(false)} /></Suspense>}
      {open?.type === 'plan' && <Suspense fallback={null}><InfoBoard read={() => engine.current?.plan() ?? null} onClose={close} onProfile={(nick) => void showPlayerCard({ nick })} me={profile?.nick ?? null} /></Suspense>}
      {saving && <Account onClose={() => { setSaving(false); refreshMail(); }} say={say} created={!!profile?.nick} email={email} onEmail={setEmail} telegram={{ ...tgRow, share: details.share_socials, onShare: (on) => { const d = { ...details, share_socials: on }; setDetails(d); void store.saveProfileDetails(d).catch((e: Error) => say(e.message)); } }} />}
      {signin && <SignIn onClose={() => setSignin(false)} lose={!!profile?.appearance && !email && profile?.tg_id == null} />}
      {micGate && <div className="absolute inset-0 z-40"><MicGate problem={micGate.problem} busy={micGate.busy} onTry={() => void toggleMic()} onClose={() => setMicGate(null)} /></div>}
      {inviting && <Invite nick={look.name} look={look} aura={profile?.aura ?? 0} city={passport.city} trait={passport.trait} onClose={() => setInviting(false)} say={say} />}
      {open?.type === 'piano' && <Suspense fallback={null}><Piano onClose={close} onSong={(id) => hall.current?.piano(id)} onView={(on) => engine.current?.pianoView(on)} onLight={(m) => engine.current?.pianoLight(m)} onNote={(m, v, on) => { hall.current?.note(m, v, on); engine.current?.pianoKey(m, on); }} /></Suspense>}
      {open?.type === 'myroom' && <Suspense fallback={null}><MyRoom inRoom={engine.current?.inPlayerRoom ?? false} onGo={(room, token) => hall.current?.go(room, token)} onClose={close} /></Suspense>}
      {profile && open?.type === 'music' && <Jukebox onClose={close} state={machine} heard={heard} wallet={profile.wallet} muted={muted} busy={ordering} error={orderError} onOrder={order} onMute={() => { setMusic(false); jukebox.toggle(); }} musicVol={mix.music} onMusicVol={(v) => mixer.set({ music: v })} admin={isAdmin ? hallSound : undefined} />}
      {legend && playing && !playerCard && <HallProfile nick={legend} onOpen={() => void showPlayerCard({ nick: legend })} />}
      {playerCard && <PlayerCard profile={playerCard.profile} loading={playerCard.loading} error={playerCard.error} onClose={closePlayerCard}
        friend={playerCard.simId && !playerCard.profile?.me ? { busy: !!playerCard.asking, error: playerCard.friendError ?? '', onAsk: askFriend } : undefined}
        sound={playerCard.profile && playerCard.simId && !playerCard.profile.me ? (() => { const nick = playerCard.profile.nick, p = mix.people[nick.toLowerCase()] ?? { vol: 1, mute: false }; return { ...p, onVol: (v: number) => mixer.setPerson(nick, { vol: v }), onMute: (on: boolean) => personMute(playerCard.simId, nick, on) }; })() : undefined} />}
      {linkState && inHall && <LinkNotice state={linkState} onRetry={() => hall.current?.retry()} onReload={() => location.reload()} />}
      {toast && <div role="status" className="panel pointer-events-none absolute left-1/2 top-44 z-50 lg:top-32 w-max max-w-[90vw] -translate-x-1/2 px-5 py-3 font-extrabold">{toast}</div>}
      {DEBUG && TEST && ready && engine.current && profile && <DebugTools engine={engine.current} profile={profile} onReward={reward} onRefresh={reload} />}
    </main>
    </GameContext>
  );
}
