// Engine types. Pure data: no DOM, no fetch, no Shoe.
// Spec: docs/specs/rules/house-rules.md (Dot). Design: docs/architecture/overview.md.
//
// The engine is a synchronous state machine. It never draws cards itself.
// When `RoundState.needCards > 0` the driver (game/Table for Play, sim/runner
// for Lab) draws exactly that many cards from its Shoe and calls applyCards().
// See ADR 0003.

// ---------------------------------------------------------------- cards

/** Deck of Cards API `value` field. A ten is "10" here but "0" in `code`. */
export type CardValue =
  | 'ACE' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10'
  | 'JACK' | 'QUEEN' | 'KING';

export type CardSuit = 'SPADES' | 'DIAMONDS' | 'CLUBS' | 'HEARTS';

/**
 * Same shape as a Deck of Cards API card. LocalShoe fills `image` with
 * https://deckofcardsapi.com/static/img/<code>.png so the UI has one code path.
 * Engine logic reads `value` only (never parse `code`, rules spec 4.1).
 */
export interface Card {
  readonly code: string;
  readonly value: CardValue;
  readonly suit: CardSuit;
  readonly image?: string;
  readonly images?: { readonly svg: string; readonly png: string };
}

/** Upcard / pair-rank key used by Harper's charts. J/Q/K map to "10". */
export type RankKey = '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'A';

// ---------------------------------------------------------------- rules

/** Exactly the flags in house-rules.md section 1. Unknown keys are rejected. */
export interface HouseRules {
  readonly decks: number;                       // integer 1-8
  readonly dealerHitsSoft17: boolean;
  readonly blackjackPayout: 1.5 | 1.2 | 1.0;
  readonly dealerPeeks: boolean;
  readonly doubleOn: 'any2' | '9-11' | '10-11';
  readonly doubleAfterSplit: boolean;
  readonly maxSplitHands: number;               // integer 1-4
  readonly resplitAces: boolean;
  readonly hitSplitAces: boolean;
  readonly surrender: 'none' | 'late';
  readonly insurance: boolean;
  readonly penetration: number;                 // 0.50-0.90
}

/** Validates raw JSON (e.g. house-rules.default.json). Throws on unknown key or bad value. */
export type ParseHouseRules = (raw: unknown) => HouseRules;

// ---------------------------------------------------------------- hands

/** Result of evaluating a set of cards (rules spec 4.2/4.3). */
export interface HandValue {
  readonly hard: number;      // aces as 1
  readonly total: number;     // best total <= 21 if possible
  readonly soft: boolean;     // an ace is counted as 11
  readonly bust: boolean;
  readonly isPair: boolean;   // two cards, same point value (any two 10-values)
  readonly pairRank: RankKey | null;
}

export type EvaluateHand = (cards: readonly Card[]) => HandValue;

export type HandStatus =
  | 'waiting'      // split hand not yet reached (has 1 card)
  | 'active'       // the hand the player is acting on
  | 'stood'
  | 'bust'
  | 'doubled'      // doubled and received its one card
  | 'surrendered'
  | 'natural'      // original unsplit two-card 21
  | 'done';        // auto-complete: 21, or split ace with its one card

export interface Hand {
  readonly cards: readonly Card[];
  /** Current stake on this hand, in units (initial bet x2 if doubled). */
  readonly bet: number;
  readonly status: HandStatus;
  readonly fromSplit: boolean;
  readonly splitAces: boolean;
  /** Number of decisions taken on this hand (surrender only legal at 0 on the original hand). */
  readonly decisions: number;
  readonly value: HandValue;
}

export type Action = 'hit' | 'stand' | 'double' | 'split' | 'surrender';

// ---------------------------------------------------------------- round

export type RoundPhase =
  | 'dealing'      // initial four cards outstanding (needCards = 4)
  | 'insurance'    // upcard Ace and insurance offered: call applyInsurance()
  | 'player'       // call applyAction() for hands[activeHand]; may need cards first
  | 'dealer'       // dealer drawing; needCards = 1 until done
  | 'settled';     // result is set; round is over

export type InsuranceState = 'notOffered' | 'offered' | 'taken' | 'declined';

/**
 * Something the driver or UI may care about. `events` is append-only for the
 * life of a round; drivers remember the last index they consumed.
 * `cardVisible` is THE source for counting (counting.md: count when visible).
 */
export type RoundEvent =
  | { readonly type: 'cardVisible'; readonly card: Card; readonly to: 'player' | 'dealer'; readonly handIndex?: number }
  | { readonly type: 'holeRevealed'; readonly card: Card }
  | { readonly type: 'peek'; readonly dealerNatural: boolean }
  | { readonly type: 'split'; readonly handIndex: number }
  | { readonly type: 'illegalAction'; readonly requested: Action; readonly used: Action };

export interface DealerState {
  /** cards[1] is the hole card. The UI must render it face-down until holeRevealed. */
  readonly cards: readonly Card[];
  readonly holeRevealed: boolean;
  readonly value: HandValue;
}

/** Immutable snapshot. Every engine call returns a new one. */
export interface RoundState {
  readonly rules: HouseRules;
  readonly phase: RoundPhase;
  /** > 0 means: draw this many cards and call applyCards before anything else. */
  readonly needCards: number;
  readonly initialBet: number;
  readonly hands: readonly Hand[];
  /** Index into hands, or -1 when no player hand is active. */
  readonly activeHand: number;
  readonly dealer: DealerState;
  readonly insurance: InsuranceState;
  /** Legal actions for hands[activeHand] right now (empty if needCards > 0 or not player phase). */
  readonly legalActions: readonly Action[];
  readonly events: readonly RoundEvent[];
  /** Every card consumed this round, in draw order (for emergency reshuffle "on table"). */
  readonly cardsConsumed: readonly Card[];
  readonly result: RoundResult | null;
}

export type HandOutcome = 'blackjack' | 'win' | 'push' | 'lose' | 'bust' | 'surrender';

export interface HandResult {
  readonly cards: readonly Card[];
  readonly value: HandValue;
  readonly bet: number;           // final stake incl. double
  readonly doubled: boolean;
  readonly fromSplit: boolean;
  readonly outcome: HandOutcome;
  readonly net: number;           // units, signed
}

/** Rules spec section 8 step 10. */
export interface RoundResult {
  readonly initialBet: number;
  readonly hands: readonly HandResult[];
  readonly dealer: { readonly cards: readonly Card[]; readonly value: HandValue; readonly natural: boolean };
  readonly insuranceBet: number;  // 0 if not taken; else initialBet / 2
  readonly insuranceNet: number;
  readonly roundNet: number;      // sum(hand nets) + insuranceNet
  /** initialBet + doubles + split bets + insuranceBet. */
  readonly totalWagered: number;
  readonly cardsConsumed: readonly Card[];
}

// ---------------------------------------------------------------- engine API
// Rory implements these in src/engine/ and re-exports them from src/engine/index.ts.

export type StartRound = (rules: HouseRules, initialBet: number) => RoundState;
export type ApplyCards = (state: RoundState, cards: readonly Card[]) => RoundState;
export type ApplyInsurance = (state: RoundState, take: boolean) => RoundState;
/**
 * Applies a legal action. If `action` is not in state.legalActions the engine
 * substitutes a fallback (double->hit, surrender->hit, split->hit, else stand)
 * and appends an `illegalAction` event. It never throws for an illegal action,
 * so a buggy strategy shows up in stats instead of crashing a 1M-round run.
 */
export type ApplyAction = (state: RoundState, action: Action) => RoundState;

export interface EngineApi {
  readonly parseHouseRules: ParseHouseRules;
  readonly evaluateHand: EvaluateHand;
  readonly startRound: StartRound;
  readonly applyCards: ApplyCards;
  readonly applyInsurance: ApplyInsurance;
  readonly applyAction: ApplyAction;
}
