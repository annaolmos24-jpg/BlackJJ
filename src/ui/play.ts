// Play screen entry (index.html). Owner: Juno.
// Talks only to createTable() from src/game/table.ts (see src/game/types.ts),
// plus the strategy registry for the optional basic-strategy hint.
// The Table snapshot is the single source of truth; this file only renders it.

import './styles.css';
import type { Action, Hand, HandOutcome, HandResult, RoundState } from '../engine/types';
import type { Table, TableEvent, TableSnapshot } from '../game/types';
import { MAX_BET, MIN_BET, STARTING_BANKROLL } from '../game/types';
import { createTable } from '../game/table';
import { getStrategy, toObservation } from '../strategy/index';
import { DEFAULT_RULES, describeRules } from './rules';
import {
  type LiveRegion,
  cardLabel, fmtSigned, fmtUnits, h, isRecord, loadJson, mountShell, rankName, renderCard, saveJson,
} from './shared';

// ---------------------------------------------------------------- settings (UI-only state)

const SETTINGS_KEY = 'bjlab:v1:settings';

interface PlaySettings {
  bet: number;
  showCount: boolean;
  showHint: boolean;
}

const DEFAULT_SETTINGS: PlaySettings = { bet: 10, showCount: false, showHint: false };

function validateSettings(raw: unknown): PlaySettings | null {
  if (!isRecord(raw)) return null;
  const { bet, showCount, showHint } = raw;
  if (typeof bet !== 'number' || !Number.isInteger(bet) || bet < MIN_BET || bet > MAX_BET) return null;
  if (typeof showCount !== 'boolean' || typeof showHint !== 'boolean') return null;
  return { bet, showCount, showHint };
}

const settings: PlaySettings = loadJson(SETTINGS_KEY, { ...DEFAULT_SETTINGS }, validateSettings);
const saveSettings = () => saveJson(SETTINGS_KEY, settings);

// ---------------------------------------------------------------- labels

const ACTIONS: readonly { action: Action; label: string; key: string }[] = [
  { action: 'hit', label: 'Hit', key: 'H' },
  { action: 'stand', label: 'Stand', key: 'S' },
  { action: 'double', label: 'Double', key: 'D' },
  { action: 'split', label: 'Split', key: 'P' },
  { action: 'surrender', label: 'Surrender', key: 'R' },
];
const ACTION_LABEL: Record<Action, string> = { hit: 'Hit', stand: 'Stand', double: 'Double', split: 'Split', surrender: 'Surrender' };

const OUTCOME_LABEL: Record<HandOutcome, string> = {
  blackjack: 'Blackjack', win: 'Win', push: 'Push', lose: 'Lose', bust: 'Bust', surrender: 'Surrendered',
};

const STATUS_LABEL: Partial<Record<Hand['status'], string>> = {
  waiting: 'Waiting', active: 'Your turn', stood: 'Stood', bust: 'Bust', doubled: 'Doubled',
  surrendered: 'Surrendered', natural: 'Blackjack', done: 'Done',
};

function totalText(v: Hand['value'], natural: boolean): string {
  if (natural) return 'Blackjack';
  if (v.bust) return `Bust (${v.total})`;
  return v.soft ? `soft ${v.total}` : String(v.total);
}

// ---------------------------------------------------------------- DOM

const { main, live } = mountShell('play', 'Play');
main.classList.add('page-play');

const statusBar = h('section', { class: 'status-bar', 'aria-label': 'Table status' });
const bankrollEl = h('strong', { class: 'stat__value' }, '…');
const shoeEl = h('span', { class: 'stat__value' }, '…');
const offlineBadge = h('span', { class: 'badge badge--warn', hidden: true }, 'Offline shoe in use');
const countEl = h('span', { class: 'stat__value' }, '');
const countStat = h('div', { class: 'stat', hidden: true }, h('span', { class: 'stat__label' }, 'Hi-Lo count'), countEl);
statusBar.append(
  h('div', { class: 'stat' }, h('span', { class: 'stat__label' }, 'Bankroll (units)'), bankrollEl),
  h('div', { class: 'stat' }, h('span', { class: 'stat__label' }, 'Shoe'), shoeEl),
  countStat,
  offlineBadge,
);

const messageEl = h('div', { class: 'messages' });

const dealerCards = h('div', { class: 'cards' });
const dealerTotal = h('p', { class: 'hand__total' });
const dealerArea = h('section', { class: 'area area--dealer', 'aria-labelledby': 'dealer-h' },
  h('h2', { id: 'dealer-h' }, 'Dealer'), dealerCards, dealerTotal);

const handsList = h('ol', { class: 'hands' });
const playerArea = h('section', { class: 'area area--player', 'aria-labelledby': 'player-h' },
  h('h2', { id: 'player-h' }, 'You'), handsList);

const busyEl = h('p', { class: 'busy', hidden: true }, h('span', { class: 'spinner', 'aria-hidden': 'true' }), ' Drawing cards…');
const felt = h('div', { class: 'felt', 'aria-busy': 'false' }, dealerArea, busyEl, playerArea);

// Bet + deal
const betInput = h('input', {
  id: 'bet', type: 'number', inputmode: 'numeric', min: MIN_BET, max: MAX_BET, step: 1, value: settings.bet, required: true,
  'aria-describedby': 'bet-help',
});
const betHelp = h('span', { id: 'bet-help', class: 'help' }, `${MIN_BET}–${MAX_BET} units`);
const dealBtn = h('button', { type: 'submit', class: 'btn btn--primary', 'aria-keyshortcuts': 'N' }, 'Deal ', h('kbd', {}, 'N'));
const betForm = h('form', { class: 'bet-form', novalidate: true },
  h('label', { for: 'bet' }, 'Bet'), betInput, dealBtn, betHelp);

// Actions
const actionButtons = new Map<Action, HTMLButtonElement>();
const actionsRow = h('div', { class: 'actions', role: 'group', 'aria-label': 'Player actions' });
for (const a of ACTIONS) {
  const btn = h('button', { type: 'button', class: 'btn', disabled: true, 'aria-keyshortcuts': a.key }, `${a.label} `, h('kbd', {}, a.key));
  btn.addEventListener('click', () => void doAction(a.action));
  actionButtons.set(a.action, btn);
  actionsRow.append(btn);
}

// Insurance step
const insuranceText = h('p', {});
const takeInsBtn = h('button', { type: 'button', class: 'btn', 'aria-keyshortcuts': 'Y' }, 'Take ', h('kbd', {}, 'Y'));
const declineInsBtn = h('button', { type: 'button', class: 'btn', 'aria-keyshortcuts': 'X' }, 'Decline ', h('kbd', {}, 'X'));
const insuranceBox = h('div', { class: 'insurance', role: 'group', 'aria-label': 'Insurance', hidden: true },
  insuranceText, h('div', { class: 'actions' }, takeInsBtn, declineInsBtn));
takeInsBtn.addEventListener('click', () => void doInsurance(true));
declineInsBtn.addEventListener('click', () => void doInsurance(false));

// Hint
const hintEl = h('p', { class: 'hint', hidden: true });

// Bankroll reset / offline switch
const resetBtn = h('button', { type: 'button', class: 'btn btn--primary', hidden: true }, `Reset bankroll to ${STARTING_BANKROLL}`);
const offlineBtn = h('button', { type: 'button', class: 'btn btn--ghost', hidden: true }, 'Play offline (local shoe)');
resetBtn.addEventListener('click', () => {
  table?.resetBankroll();
  live.say(`Bankroll reset to ${STARTING_BANKROLL} units`);
  betInput.focus();
});
offlineBtn.addEventListener('click', () => void connect(true));

const controls = h('section', { class: 'controls', 'aria-label': 'Controls' },
  betForm, actionsRow, insuranceBox, hintEl, h('div', { class: 'actions' }, resetBtn, offlineBtn));

// Outcome
const outcomeEl = h('section', { class: 'outcome', 'aria-labelledby': 'outcome-h', hidden: true });

// Options
const countToggle = h('input', { type: 'checkbox', id: 'opt-count', checked: settings.showCount });
const hintToggle = h('input', { type: 'checkbox', id: 'opt-hint', checked: settings.showHint });
countToggle.addEventListener('change', () => { settings.showCount = countToggle.checked; saveSettings(); rerender(); });
hintToggle.addEventListener('change', () => { settings.showHint = hintToggle.checked; saveSettings(); lastHintFeedback = ''; rerender(); });
const options = h('section', { class: 'options', 'aria-labelledby': 'options-h' },
  h('h2', { id: 'options-h' }, 'Options'),
  h('div', { class: 'check' }, countToggle, h('label', { for: 'opt-count' }, 'Show running and true count (Hi-Lo)')),
  h('div', { class: 'check' }, hintToggle, h('label', { for: 'opt-hint' }, 'Show basic-strategy hint')),
  h('p', { class: 'help' }, `House rules: ${describeRules(DEFAULT_RULES)}. Bets in units.`),
  h('h3', {}, 'Keyboard shortcuts'),
  h('ul', { class: 'shortcuts' },
    h('li', {}, h('kbd', {}, 'N'), ' deal a new round'),
    h('li', {}, h('kbd', {}, 'H'), ' hit, ', h('kbd', {}, 'S'), ' stand, ', h('kbd', {}, 'D'), ' double, ', h('kbd', {}, 'P'), ' split, ', h('kbd', {}, 'R'), ' surrender'),
    h('li', {}, h('kbd', {}, 'Y'), ' take insurance, ', h('kbd', {}, 'X'), ' decline insurance'),
  ),
);

main.append(statusBar, messageEl, felt, controls, outcomeEl, options);

// ---------------------------------------------------------------- messages

function showMessage(kind: 'error' | 'info', text: string, extra?: HTMLElement): void {
  const dismiss = h('button', { type: 'button', class: 'btn btn--ghost btn--small' }, 'Dismiss');
  const box = h('div', { class: `message message--${kind}`, role: kind === 'error' ? 'alert' : null },
    h('span', {}, text), extra ?? null, dismiss);
  dismiss.addEventListener('click', () => box.remove());
  if (kind === 'info') {
    // Info messages replace older info messages and fade after a while.
    messageEl.querySelectorAll('.message--info').forEach((m) => m.remove());
    setTimeout(() => box.remove(), 6000);
    live.say(text);
  }
  messageEl.append(box);
}

function errorText(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

// ---------------------------------------------------------------- table wiring

let table: Table | null = null;
let unsubscribe: (() => void) | null = null;
let connecting = false;

// Per-round UI bookkeeping (derived, never fed back into the Table).
let roundNo = 0;
let eventsSeen = 0;
let outcomeAnnounced = false;
const seenCards = new Set<string>();
let lastHintFeedback = '';

async function connect(forceOffline: boolean): Promise<void> {
  if (connecting) return;
  connecting = true;
  const startingBankroll = table ? table.snapshot().bankroll : undefined;
  unsubscribe?.();
  unsubscribe = null;
  table = null;
  renderLoading(forceOffline ? 'Switching to the offline shoe…' : 'Shuffling a fresh shoe…');
  try {
    const t = await createTable({ rules: DEFAULT_RULES, forceOffline, ...(startingBankroll !== undefined ? { startingBankroll } : {}) });
    table = t;
    unsubscribe = t.subscribe(onTableEvent);
    roundNo = 0; eventsSeen = 0; outcomeAnnounced = false; seenCards.clear();
    render(t.snapshot());
    if (forceOffline) live.say('Offline shoe in use');
  } catch (err) {
    const retry = h('button', { type: 'button', class: 'btn btn--small' }, 'Retry');
    const offline = h('button', { type: 'button', class: 'btn btn--small' }, 'Play offline');
    retry.addEventListener('click', () => { retry.closest('.message')?.remove(); void connect(false); });
    offline.addEventListener('click', () => { offline.closest('.message')?.remove(); void connect(true); });
    showMessage('error', `Could not start the table: ${errorText(err)}`, h('span', { class: 'message__actions' }, retry, offline));
    renderLoading('Table not started.');
  } finally {
    connecting = false;
  }
}

function onTableEvent(snap: TableSnapshot, event: TableEvent): void {
  switch (event.type) {
    case 'shuffled':
      showMessage('info', event.reason === 'cut' ? 'Shoe shuffled (cut card reached).' : 'Shoe shuffled (ran out of cards).');
      break;
    case 'offline':
      showMessage('error', `Offline shoe in use. The card API was unavailable (${event.reason}).`);
      break;
    case 'error':
      showMessage('error', event.message);
      break;
    case 'change':
      break;
  }
  announceRoundEvents(snap);
  render(snap);
}

async function run(task: () => Promise<void>): Promise<void> {
  const hadFocusInControls = controls.contains(document.activeElement);
  try {
    await task();
  } catch (err) {
    showMessage('error', errorText(err));
  }
  if (table) render(table.snapshot());
  if (hadFocusInControls) restoreFocus();
}

/**
 * Buttons are disabled while a draw is in flight, which drops keyboard focus
 * to <body>. Put it back on the next sensible control.
 */
function restoreFocus(): void {
  const active = document.activeElement;
  if (active && active !== document.body && !(active as HTMLButtonElement).disabled && (active as HTMLElement).offsetParent !== null) return;
  const candidates: HTMLElement[] = [...actionButtons.values(), takeInsBtn, dealBtn, resetBtn];
  const next = candidates.find((b) => !(b as HTMLButtonElement).disabled && b.offsetParent !== null);
  next?.focus();
}

function currentBet(): number | null {
  const n = Number(betInput.value);
  if (!Number.isInteger(n)) return null;
  const snap = table?.snapshot();
  const max = snap ? Math.min(snap.maxBet, Math.floor(snap.bankroll)) : MAX_BET;
  const min = snap ? snap.minBet : MIN_BET;
  return n >= min && n <= max ? n : null;
}

async function doDeal(): Promise<void> {
  const t = table;
  if (!t || !t.snapshot().canDeal) return;
  const bet = currentBet();
  if (bet === null) {
    betInput.setAttribute('aria-invalid', 'true');
    live.say('Enter a whole-number bet within the limits');
    betInput.focus();
    return;
  }
  betInput.removeAttribute('aria-invalid');
  settings.bet = bet;
  saveSettings();
  roundNo += 1;
  eventsSeen = 0;
  outcomeAnnounced = false;
  seenCards.clear();
  lastHintFeedback = '';
  await run(() => t.deal(bet));
}

async function doAction(action: Action): Promise<void> {
  const t = table;
  if (!t) return;
  const snap = t.snapshot();
  if (!snap.legalActions.includes(action)) return;
  if (settings.showHint) {
    const rec = recommend(snap);
    lastHintFeedback = rec === null ? ''
      : rec === action ? `You chose ${ACTION_LABEL[action]}, matching basic strategy.`
      : `You chose ${ACTION_LABEL[action]}; basic strategy says ${ACTION_LABEL[rec]}.`;
    if (lastHintFeedback) live.say(lastHintFeedback);
  }
  await run(() => t.act(action));
}

async function doInsurance(take: boolean): Promise<void> {
  const t = table;
  if (!t) return;
  const snap = t.snapshot();
  if (snap.busy || snap.round?.phase !== 'insurance') return;
  await run(() => t.insurance(take));
}

betForm.addEventListener('submit', (e) => { e.preventDefault(); void doDeal(); });
betInput.addEventListener('input', () => { betInput.removeAttribute('aria-invalid'); if (table) render(table.snapshot()); });

// ---------------------------------------------------------------- hint

/** Basic-strategy recommendation for the active hand, or null if not applicable. */
function recommend(snap: TableSnapshot): Action | null {
  const round = snap.round;
  if (!round || round.phase !== 'player' || round.activeHand < 0 || round.needCards > 0) return null;
  try {
    return getStrategy('basic').decide(toObservation(round, snap.count));
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------- announcements

function announceRoundEvents(snap: TableSnapshot): void {
  const round = snap.round;
  if (!round) return;
  const multi = round.hands.length > 1;
  const parts: string[] = [];
  for (let i = eventsSeen; i < round.events.length; i++) {
    const ev = round.events[i];
    if (!ev) continue;
    switch (ev.type) {
      case 'cardVisible':
        parts.push(ev.to === 'dealer'
          ? `Dealer: ${cardLabel(ev.card)}`
          : `${multi && ev.handIndex !== undefined ? `Hand ${ev.handIndex + 1}` : 'You'}: ${cardLabel(ev.card)}`);
        break;
      case 'holeRevealed':
        parts.push(`Dealer turns over ${cardLabel(ev.card)}`);
        break;
      case 'peek':
        if (ev.dealerNatural) parts.push('Dealer has blackjack');
        break;
      case 'split':
        parts.push(`Hand ${ev.handIndex + 1} split`);
        break;
      case 'illegalAction':
        break;
    }
  }
  eventsSeen = round.events.length;
  if (parts.length > 0 && round.phase === 'player' && round.activeHand >= 0) {
    const hand = round.hands[round.activeHand];
    if (hand) parts.push(`${multi ? `Hand ${round.activeHand + 1}` : 'Your'} total ${totalText(hand.value, hand.status === 'natural')}`);
  }
  if (round.phase === 'insurance' && snap.canInsure && parts.length > 0) parts.push('Insurance offered');
  if (round.phase === 'settled' && round.result && !outcomeAnnounced) {
    outcomeAnnounced = true;
    parts.push(outcomeSummary(round));
  }
  for (const p of parts) live.say(p);
}

function outcomeSummary(round: RoundState): string {
  const r = round.result;
  if (!r) return '';
  const multi = r.hands.length > 1;
  const handParts = r.hands.map((hr, i) =>
    `${multi ? `Hand ${i + 1}: ` : ''}${OUTCOME_LABEL[hr.outcome]} ${fmtSigned(hr.net)}`);
  const ins = r.insuranceBet > 0 ? `; insurance ${fmtSigned(r.insuranceNet)}` : '';
  return `Round over. ${handParts.join(', ')}${ins}. Net ${fmtSigned(r.roundNet)} units`;
}

// ---------------------------------------------------------------- render

function renderLoading(text: string): void {
  bankrollEl.textContent = '…';
  shoeEl.textContent = text;
  felt.setAttribute('aria-busy', 'true');
  dealBtn.disabled = true;
  for (const btn of actionButtons.values()) btn.disabled = true;
  insuranceBox.hidden = true;
}

function rerender(): void {
  if (table) render(table.snapshot());
}

function cardKey(where: string, idx: number): string {
  return `${roundNo}:${where}:${idx}`;
}

function isNewCard(key: string): boolean {
  if (seenCards.has(key)) return false;
  seenCards.add(key);
  return true;
}

function render(snap: TableSnapshot): void {
  const round = snap.round;
  const inRound = round !== null && round.phase !== 'settled';

  // Status bar
  bankrollEl.textContent = fmtUnits(snap.bankroll);
  const toCut = Math.max(0, snap.shoe.cutIndex - snap.shoe.dealtSinceShuffle);
  shoeEl.textContent = `${snap.shoe.remaining} of ${snap.shoe.totalCards} cards left · cut card in ${toCut}`;
  offlineBadge.hidden = snap.shoe.kind !== 'local';
  countStat.hidden = !settings.showCount;
  if (settings.showCount) {
    countEl.textContent = `running ${fmtSigned(snap.count.running)}, true ${fmtSigned(snap.count.true)} (${snap.count.decksRemaining.toFixed(1)} decks left)`;
  }

  // Busy
  felt.setAttribute('aria-busy', String(snap.busy));
  busyEl.hidden = !snap.busy;

  // Dealer
  renderDealer(round);

  // Player hands
  renderHands(round);

  // Bet / deal
  const canDeal = snap.canDeal && table !== null;
  betInput.max = String(Math.max(snap.minBet, Math.min(snap.maxBet, Math.floor(snap.bankroll))));
  betInput.disabled = !canDeal;
  dealBtn.disabled = !canDeal || currentBet() === null;
  betHelp.textContent = `${snap.minBet}–${Math.min(snap.maxBet, Math.max(snap.minBet, Math.floor(snap.bankroll)))} units`;

  // Actions
  for (const [action, btn] of actionButtons) btn.disabled = !snap.legalActions.includes(action);
  actionsRow.hidden = !inRound;

  // Insurance
  const insurancePhase = round?.phase === 'insurance' && snap.canInsure;
  insuranceBox.hidden = !insurancePhase;
  if (insurancePhase && round) {
    const evenMoney = round.hands[0]?.status === 'natural';
    const cost = round.initialBet / 2;
    insuranceText.textContent = evenMoney
      ? `Dealer shows an Ace and you have blackjack. Take even money (insurance costs ${fmtUnits(cost)} units)?`
      : `Dealer shows an Ace. Take insurance for ${fmtUnits(cost)} units? It pays 2:1 if the dealer has blackjack.`;
    takeInsBtn.firstChild!.textContent = evenMoney ? 'Take even money ' : 'Take insurance ';
    takeInsBtn.disabled = snap.busy;
    declineInsBtn.disabled = snap.busy;
  }

  // Hint
  const rec = settings.showHint ? recommend(snap) : null;
  hintEl.hidden = !settings.showHint || (rec === null && !lastHintFeedback);
  hintEl.replaceChildren();
  if (settings.showHint) {
    if (rec !== null) {
      const unavailable = !snap.legalActions.includes(rec) && !snap.busy;
      hintEl.append(h('span', {}, 'Basic strategy: ', h('strong', {}, ACTION_LABEL[rec]),
        unavailable ? ' (not available with your bankroll)' : ''));
    }
    if (lastHintFeedback) hintEl.append(h('span', { class: 'hint__feedback' }, lastHintFeedback));
  }

  // Reset / offline
  const broke = !inRound && !snap.busy && snap.bankroll < snap.minBet;
  resetBtn.hidden = !broke;
  offlineBtn.hidden = snap.shoe.kind === 'local' || inRound || snap.busy;

  // Outcome
  renderOutcome(round);
}

function renderDealer(round: RoundState | null): void {
  dealerCards.replaceChildren();
  if (!round) {
    dealerTotal.textContent = 'Place a bet and press Deal.';
    return;
  }
  const d = round.dealer;
  d.cards.forEach((card, i) => {
    const hidden = i === 1 && !d.holeRevealed;
    dealerCards.append(renderCard(hidden ? null : card, isNewCard(cardKey(hidden ? 'dh' : 'd', i))));
  });
  if (d.holeRevealed) {
    const natural = d.cards.length === 2 && d.value.total === 21;
    dealerTotal.textContent = `Total: ${totalText(d.value, natural)}`;
  } else {
    const up = d.cards[0];
    dealerTotal.textContent = up ? `Showing: ${rankName(up)}` : '';
  }
}

function renderHands(round: RoundState | null): void {
  handsList.replaceChildren();
  if (!round) return;
  const multi = round.hands.length > 1;
  round.hands.forEach((hand, i) => {
    const active = round.phase === 'player' && i === round.activeHand;
    const result: HandResult | undefined = round.result?.hands[i];
    const cards = h('div', { class: 'cards' });
    hand.cards.forEach((card, j) => cards.append(renderCard(card, isNewCard(cardKey(`p${i}`, j)))));
    const statusLabel = result ? OUTCOME_LABEL[result.outcome] : STATUS_LABEL[hand.status] ?? '';
    const li = h('li', {
      class: `hand${active ? ' hand--active' : ''}${result ? ` hand--${result.net > 0 ? 'won' : result.net < 0 ? 'lost' : 'push'}` : ''}`,
      'aria-current': active ? 'true' : null,
      'aria-label': multi ? `Hand ${i + 1} of ${round.hands.length}${active ? ', your turn' : ''}` : null,
    },
      multi ? h('h3', { class: 'hand__title' }, `Hand ${i + 1}`, active ? h('span', { class: 'badge' }, 'Playing') : null) : null,
      cards,
      h('p', { class: 'hand__total' },
        h('span', {}, `Total: ${totalText(hand.value, hand.status === 'natural')}`),
        h('span', {}, `Bet ${fmtUnits(hand.bet)}`),
        statusLabel ? h('span', { class: 'hand__status' }, statusLabel) : null,
        result ? h('span', { class: 'hand__net' }, `${fmtSigned(result.net)} units`) : null,
      ),
    );
    handsList.append(li);
  });
}

function renderOutcome(round: RoundState | null): void {
  const r = round?.phase === 'settled' ? round.result : null;
  outcomeEl.hidden = !r;
  if (!r) { outcomeEl.replaceChildren(); return; }
  const multi = r.hands.length > 1;
  const rows = r.hands.map((hr, i) => h('li', {},
    `${multi ? `Hand ${i + 1}: ` : ''}${OUTCOME_LABEL[hr.outcome]}${hr.doubled ? ' (doubled)' : ''} — `,
    h('strong', {}, `${fmtSigned(hr.net)} units`)));
  if (r.insuranceBet > 0) rows.push(h('li', {}, 'Insurance — ', h('strong', {}, `${fmtSigned(r.insuranceNet)} units`)));
  outcomeEl.replaceChildren(
    h('h2', { id: 'outcome-h' }, 'Round result'),
    h('ul', {}, ...rows),
    h('p', { class: `outcome__net outcome__net--${r.roundNet > 0 ? 'won' : r.roundNet < 0 ? 'lost' : 'push'}` },
      `Net this round: ${fmtSigned(r.roundNet)} units`),
    h('p', { class: 'help' }, 'Press N or Deal for the next round.'),
  );
}

// ---------------------------------------------------------------- keyboard

const KEY_ACTIONS: Record<string, Action> = { h: 'hit', s: 'stand', d: 'double', p: 'split', r: 'surrender' };

document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  const target = e.target as HTMLElement | null;
  if (target && (target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' ||
      (target instanceof HTMLInputElement && target.type !== 'number' && target.type !== 'checkbox'))) return;
  const key = e.key.toLowerCase();
  const snap = table?.snapshot();
  if (!snap) return;
  const action = KEY_ACTIONS[key];
  if (action && snap.legalActions.includes(action)) {
    e.preventDefault();
    void doAction(action);
  } else if (key === 'n' && snap.canDeal) {
    e.preventDefault();
    void doDeal();
  } else if ((key === 'y' || key === 'x') && snap.round?.phase === 'insurance' && snap.canInsure && !snap.busy) {
    e.preventDefault();
    void doInsurance(key === 'y');
  }
});

// ---------------------------------------------------------------- start

void connect(false);
