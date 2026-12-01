// Round state machine (ADR 0003, rules spec 3-8).
//
// Pure and synchronous. Every public call takes an immutable RoundState and
// returns a new one; internally we copy into a mutable Draft, mutate it and
// hand it back as a fresh snapshot (the input is never touched).
// The engine never draws: it sets `needCards` and the driver calls applyCards.

import { evaluateHand, isAce, isTenValue } from './hand';
import type {
  Action,
  ApplyAction,
  ApplyCards,
  ApplyInsurance,
  Card,
  DealerState,
  Hand,
  HandOutcome,
  HandResult,
  HouseRules,
  InsuranceState,
  RoundEvent,
  RoundPhase,
  RoundResult,
  RoundState,
  StartRound,
} from './types';

interface Draft {
  rules: HouseRules;
  phase: RoundPhase;
  needCards: number;
  initialBet: number;
  hands: Hand[];
  activeHand: number;
  dealer: DealerState;
  insurance: InsuranceState;
  legalActions: readonly Action[];
  events: RoundEvent[];
  cardsConsumed: Card[];
  result: RoundResult | null;
}

const EMPTY_VALUE = evaluateHand([]);
const NO_ACTIONS: readonly Action[] = Object.freeze([]);

function draft(s: RoundState): Draft {
  return {
    rules: s.rules,
    phase: s.phase,
    needCards: s.needCards,
    initialBet: s.initialBet,
    hands: s.hands.slice(),
    activeHand: s.activeHand,
    dealer: s.dealer,
    insurance: s.insurance,
    legalActions: s.legalActions,
    events: s.events.slice(),
    cardsConsumed: s.cardsConsumed.slice(),
    result: s.result,
  };
}

function finish(d: Draft): RoundState {
  d.legalActions = computeLegalActions(d);
  return d;
}

// ---------------------------------------------------------------- start

export const startRound: StartRound = (rules, initialBet) => {
  if (typeof initialBet !== 'number' || !Number.isFinite(initialBet) || initialBet <= 0) {
    throw new Error(`startRound: initialBet must be a positive number, got ${String(initialBet)}`);
  }
  return {
    rules,
    phase: 'dealing',
    needCards: 4,
    initialBet,
    hands: [],
    activeHand: -1,
    dealer: { cards: [], holeRevealed: false, value: EMPTY_VALUE },
    insurance: 'notOffered',
    legalActions: NO_ACTIONS,
    events: [],
    cardsConsumed: [],
    result: null,
  };
};

// ---------------------------------------------------------------- cards

export const applyCards: ApplyCards = (state, cards) => {
  if (state.needCards <= 0) {
    throw new Error(`applyCards: no cards needed (phase ${state.phase})`);
  }
  if (cards.length !== state.needCards) {
    throw new Error(`applyCards: expected ${state.needCards} card(s), got ${cards.length}`);
  }
  const d = draft(state);
  for (const c of cards) d.cardsConsumed.push(c);
  d.needCards = 0;

  switch (d.phase) {
    case 'dealing':
      dealInitial(d, cards);
      break;
    case 'player':
      receivePlayerCard(d, cards[0] as Card);
      break;
    case 'dealer':
      receiveDealerCard(d, cards[0] as Card);
      dealerContinue(d);
      break;
    default:
      throw new Error(`applyCards: unexpected phase ${d.phase}`);
  }
  return finish(d);
};

function dealInitial(d: Draft, cards: readonly Card[]): void {
  const [p1, up, p2, hole] = cards as [Card, Card, Card, Card];
  const handCards = [p1, p2];
  const value = evaluateHand(handCards);
  const natural = value.total === 21;
  d.hands = [{
    cards: handCards,
    bet: d.initialBet,
    status: natural ? 'natural' : 'active',
    fromSplit: false,
    splitAces: false,
    decisions: 0,
    value,
  }];
  const dealerCards = [up, hole];
  d.dealer = { cards: dealerCards, holeRevealed: false, value: evaluateHand(dealerCards) };
  // Visible in deal order; the hole card is not visible yet.
  d.events.push(
    { type: 'cardVisible', card: p1, to: 'player', handIndex: 0 },
    { type: 'cardVisible', card: up, to: 'dealer' },
    { type: 'cardVisible', card: p2, to: 'player', handIndex: 0 },
  );

  if (d.rules.insurance && isAce(up)) {
    d.phase = 'insurance';
    d.insurance = 'offered';
    d.activeHand = -1;
    return;
  }
  peekStep(d);
}

/** Rules spec 6.1 then step 6: after insurance is decided (or not offered). */
function peekStep(d: Draft): void {
  const up = d.dealer.cards[0] as Card;
  if (d.rules.dealerPeeks && (isAce(up) || isTenValue(up))) {
    const dealerNatural = d.dealer.value.total === 21;
    d.events.push({ type: 'peek', dealerNatural });
    if (dealerNatural) {
      revealHole(d);
      settle(d);
      return;
    }
  }
  const h1 = d.hands[0] as Hand;
  if (h1.status === 'natural') {
    // No actions on a natural. Reveal the hole card and settle (no live hand, so no draw).
    startDealer(d);
    return;
  }
  d.phase = 'player';
  d.activeHand = 0;
}

function receivePlayerCard(d: Draft, card: Card): void {
  const i = d.activeHand;
  const h = d.hands[i] as Hand;
  const cards = h.cards.concat(card);
  const value = evaluateHand(cards);
  d.events.push({ type: 'cardVisible', card, to: 'player', handIndex: i });

  let status: Hand['status'];
  if (h.status === 'doubled') {
    status = value.bust ? 'bust' : 'doubled';
  } else if (value.bust) {
    status = 'bust';
  } else if (value.total === 21) {
    status = 'done';
  } else if (h.splitAces && !d.rules.hitSplitAces) {
    // One card per split ace. Only exception: A-A that may be resplit.
    status = canResplitAces(d, cards, value.isPair, value.pairRank) ? 'active' : 'done';
  } else {
    status = 'active';
  }
  d.hands[i] = { ...h, cards, value, status };
  if (status !== 'active') advance(d);
}

function canResplitAces(d: Draft, cards: readonly Card[], isPair: boolean, pairRank: string | null): boolean {
  return cards.length === 2 && isPair && pairRank === 'A' && d.rules.resplitAces
    && d.hands.length < d.rules.maxSplitHands;
}

/** Move to the next waiting hand (it draws its second card), or to the dealer. */
function advance(d: Draft): void {
  for (let j = d.activeHand + 1; j < d.hands.length; j++) {
    const h = d.hands[j] as Hand;
    if (h.status === 'waiting') {
      d.hands[j] = { ...h, status: 'active' };
      d.activeHand = j;
      d.phase = 'player';
      d.needCards = 1;
      return;
    }
  }
  startDealer(d);
}

// ---------------------------------------------------------------- insurance

export const applyInsurance: ApplyInsurance = (state, take) => {
  if (state.phase !== 'insurance' || state.needCards > 0) {
    throw new Error(`applyInsurance: not in insurance phase (phase ${state.phase})`);
  }
  const d = draft(state);
  d.insurance = take ? 'taken' : 'declined';
  peekStep(d);
  return finish(d);
};

// ---------------------------------------------------------------- actions

function fallbackFor(action: Action, legal: readonly Action[]): Action {
  if ((action === 'double' || action === 'surrender' || action === 'split') && legal.includes('hit')) {
    return 'hit';
  }
  return 'stand';
}

export const applyAction: ApplyAction = (state, action) => {
  if (state.phase !== 'player' || state.needCards > 0 || state.activeHand < 0) {
    throw new Error(`applyAction: not waiting for a player action (phase ${state.phase}, needCards ${state.needCards})`);
  }
  const d = draft(state);
  let used = action;
  if (!state.legalActions.includes(action)) {
    used = fallbackFor(action, state.legalActions);
    d.events.push({ type: 'illegalAction', requested: action, used });
  }
  const i = d.activeHand;
  const h = d.hands[i] as Hand;
  const decisions = h.decisions + 1;

  switch (used) {
    case 'hit':
      d.hands[i] = { ...h, decisions };
      d.needCards = 1;
      break;
    case 'stand':
      d.hands[i] = { ...h, decisions, status: 'stood' };
      advance(d);
      break;
    case 'double':
      d.hands[i] = { ...h, decisions, bet: h.bet * 2, status: 'doubled' };
      d.needCards = 1;
      break;
    case 'surrender':
      d.hands[i] = { ...h, decisions, status: 'surrendered' };
      advance(d);
      break;
    case 'split': {
      const [c1, c2] = h.cards as [Card, Card];
      const aces = isAce(c1);
      const left: Hand = {
        cards: [c1], bet: h.bet, status: 'active', fromSplit: true, splitAces: aces,
        decisions: 0, value: evaluateHand([c1]),
      };
      const right: Hand = {
        cards: [c2], bet: d.initialBet, status: 'waiting', fromSplit: true, splitAces: aces,
        decisions: 0, value: evaluateHand([c2]),
      };
      d.hands.splice(i, 1, left, right);
      d.events.push({ type: 'split', handIndex: i });
      d.needCards = 1; // the current hand draws its second card right away
      break;
    }
  }
  return finish(d);
};

// ---------------------------------------------------------------- legal actions

function computeLegalActions(d: Draft): readonly Action[] {
  if (d.phase !== 'player' || d.needCards > 0 || d.activeHand < 0) return NO_ACTIONS;
  const h = d.hands[d.activeHand] as Hand;
  if (h.status !== 'active') return NO_ACTIONS;
  const r = d.rules;
  const two = h.cards.length === 2;

  if (h.splitAces && !r.hitSplitAces) {
    // Only reachable for A-A that may be resplit (SC-14b).
    return canResplitAces(d, h.cards, h.value.isPair, h.value.pairRank) ? ['stand', 'split'] : ['stand'];
  }

  const out: Action[] = ['hit', 'stand'];
  if (two) {
    const t = h.value.total;
    const totalOk = r.doubleOn === 'any2'
      || (r.doubleOn === '9-11' && t >= 9 && t <= 11)
      || (r.doubleOn === '10-11' && t >= 10 && t <= 11);
    const splitOk = !h.fromSplit || (r.doubleAfterSplit && (!h.splitAces || r.hitSplitAces));
    if (totalOk && splitOk) out.push('double');

    if (h.value.isPair && d.hands.length < r.maxSplitHands
      && !(h.value.pairRank === 'A' && h.fromSplit && !r.resplitAces)) {
      out.push('split');
    }
    if (r.surrender === 'late' && !h.fromSplit && d.hands.length === 1 && h.decisions === 0) {
      out.push('surrender');
    }
  }
  return out;
}

// ---------------------------------------------------------------- dealer

function revealHole(d: Draft): void {
  if (d.dealer.holeRevealed) return;
  d.dealer = { ...d.dealer, holeRevealed: true };
  d.events.push({ type: 'holeRevealed', card: d.dealer.cards[1] as Card });
}

function isLive(h: Hand): boolean {
  return h.status !== 'bust' && h.status !== 'surrendered' && h.status !== 'natural';
}

function startDealer(d: Draft): void {
  d.phase = 'dealer';
  d.activeHand = -1;
  revealHole(d);
  const dealerNatural = d.dealer.cards.length === 2 && d.dealer.value.total === 21;
  if (dealerNatural || !d.hands.some(isLive)) {
    settle(d);
    return;
  }
  dealerContinue(d);
}

function receiveDealerCard(d: Draft, card: Card): void {
  const cards = d.dealer.cards.concat(card);
  d.dealer = { cards, holeRevealed: true, value: evaluateHand(cards) };
  d.events.push({ type: 'cardVisible', card, to: 'dealer' });
}

function dealerContinue(d: Draft): void {
  const v = d.dealer.value;
  const hit = v.total < 17 || (v.total === 17 && v.soft && d.rules.dealerHitsSoft17);
  if (hit) {
    d.phase = 'dealer';
    d.needCards = 1;
  } else {
    settle(d);
  }
}

// ---------------------------------------------------------------- settlement

function settle(d: Draft): void {
  const r = d.rules;
  const dv = d.dealer.value;
  const dealerNatural = d.dealer.cards.length === 2 && dv.total === 21;
  const base = d.initialBet;

  const hands: HandResult[] = d.hands.map((h, i) => {
    let outcome: HandOutcome;
    let net: number;
    if (dealerNatural) {
      // Peek: only H1 exists and has had no actions. No peek: OBO (rules 6.3).
      // Both reduce to: H1 natural pushes, else H1 loses the original bet; other hands 0.
      if (i === 0) {
        if (h.status === 'natural') { outcome = 'push'; net = 0; }
        else {
          outcome = h.status === 'bust' ? 'bust' : h.status === 'surrendered' ? 'surrender' : 'lose';
          net = -base;
        }
      } else {
        outcome = 'push';
        net = 0;
      }
    } else if (h.status === 'surrendered') {
      outcome = 'surrender'; net = -h.bet / 2;
    } else if (h.status === 'bust') {
      outcome = 'bust'; net = -h.bet;
    } else if (h.status === 'natural') {
      outcome = 'blackjack'; net = h.bet * r.blackjackPayout;
    } else if (dv.bust || h.value.total > dv.total) {
      outcome = 'win'; net = h.bet;
    } else if (h.value.total === dv.total) {
      outcome = 'push'; net = 0;
    } else {
      outcome = 'lose'; net = -h.bet;
    }
    return {
      cards: h.cards,
      value: h.value,
      bet: h.bet,
      doubled: h.bet > base,
      fromSplit: h.fromSplit,
      outcome,
      net,
    };
  });

  const insuranceBet = d.insurance === 'taken' ? base / 2 : 0;
  const insuranceNet = insuranceBet === 0 ? 0 : dealerNatural ? base : -insuranceBet;
  let handNet = 0;
  let staked = 0;
  for (let i = 0; i < hands.length; i++) {
    handNet += (hands[i] as HandResult).net;
    staked += (d.hands[i] as Hand).bet;
  }

  d.phase = 'settled';
  d.needCards = 0;
  d.activeHand = -1;
  d.result = {
    initialBet: base,
    hands,
    dealer: { cards: d.dealer.cards, value: dv, natural: dealerNatural },
    insuranceBet,
    insuranceNet,
    roundNet: handNet + insuranceNet,
    totalWagered: staked + insuranceBet,
    cardsConsumed: d.cardsConsumed,
  };
}
