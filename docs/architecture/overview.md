# BlackJJ Architecture Overview (first draft, 2026-12-01)

Owner: Bea. Inputs: `docs/product/` (Sterling), `docs/specs/rules/` (Dot),
`docs/specs/strategy/` (Harper). Decisions: [adr/](adr/).

Two static pages on Netlify. The Play page deals real cards from the Deck of
Cards API. The Lab page simulates millions of rounds in a Web Worker. Both use
**one pure, synchronous engine**. The engine never draws cards. It says how
many it needs, and a *driver* feeds them in. The Play driver is async
(ApiShoe). The Sim driver is sync (LocalShoe `drawSync`). That one choice keeps
the engine network-free and lets the simulator skip promises entirely.

## 1. Module diagram

```
            index.html (Play)                         lab.html (Lab)
                  |                                         |
             src/ui/play.ts  (Juno)                    src/ui/lab.ts  (Juno)
                  |                                         |          \
                  v                                         v           v
          src/game/table.ts  (Rory)                src/sim/client.ts   src/strategy/index.ts
          async driver: bankroll,                  (main thread)       (registry: names for
          count, shoe fallback                          | postMessage      the checkbox list)
            |        |        \                         v
            |        |         \                   src/sim/worker.ts  (Web Worker)
            |        |          \                       |
            |        |           \                 src/sim/runner.ts  (sync driver, chunked)
            |        |            \                  |      |      \
            v        v             v                 v      v       v
      src/shoe/   src/strategy/  src/engine/ <------ engine  strategy  shoe (LocalShoe only)
      ApiShoe     count.ts (Hi-Lo)  pure state
      LocalShoe   (Table uses only  machine
                   the counter)        ^
                                       |
                              src/specs.ts  -->  docs/specs/**/*.json
```

Allowed imports (anything else is a review finding):

| Module | May import | Must not import |
|---|---|---|
| `engine/` | `engine/` only | shoe, strategy, sim, game, ui, DOM, `fetch` |
| `shoe/` | `engine/types` | strategy, sim, game, ui, DOM |
| `strategy/` | `engine/types`, `engine/` helpers (evaluateHand), `specs.ts` | shoe, sim, game, ui, DOM |
| `sim/` | engine, strategy, `shoe/` LocalShoe + rng | ApiShoe, game, ui, DOM (worker has no DOM) |
| `game/` | engine, shoe, strategy/count | sim, ui, DOM |
| `ui/` | `game/`, `sim/client` + `sim/types`, `strategy/index` (metadata), `*/types`, `shoe/types` constants | engine functions directly, `sim/runner` |
| `specs.ts` | `docs/specs/**/*.json` | everything else |

Only `shoe/api-shoe.ts` calls `fetch`. Only `sim/client.ts` constructs a Worker.

## 2. Data flow

### Play (one round)
```
ui: deal(bet) --> Table
  Table: if shoe.needsShuffle(rules.penetration): await shoe.shuffle(); counter.reset(); emit 'shuffled'
  Table: state = startRound(rules, bet)                   // phase 'dealing', needCards 4
  loop while state.needCards > 0:
      cards = await shoe.draw(state.needCards)            // ApiShoe: 1 HTTP call, 5 s timeout
        on ShoeError(timeout|network|api): shoe = createLocalShoe(...); emit 'offline'; retry draw
        on ShoeError(exhausted): await shoe.reshuffleExcept(state.cardsConsumed); retry
      state = applyCards(state, cards)
      feed new 'cardVisible' / 'holeRevealed' events to counter
      notify subscribers (UI re-renders from snapshot)
  phase 'insurance' -> ui calls insurance(take) -> applyInsurance
  phase 'player'    -> ui calls act(action)     -> applyAction -> (needCards loop)
  phase 'dealer'    -> needCards loop until settled
  phase 'settled'   -> bankroll += stakes on the table + result.roundNet; canDeal = true
```

### Lab (one run)
```
ui: startSimulation(config, onProgress) --> client.ts --postMessage{start}--> worker.ts
  worker: runSimulation(config, hooks)
    for each strategyId (sequential, fresh LocalShoe with the SAME seed):
      loop rounds, in chunks of ~5,000:
        if shoe.needsShuffle(p): shoe.shuffleSync(); counter.reset()
        bet = strategy.bet?({trueCount, bankroll: Infinity, unit: 1}) ?? 1   (0 = sit out, still deal and count)
        state = startRound(rules, bet)
        while not settled:
          if needCards: state = applyCards(state, shoe.drawSync(needCards)); count new visible cards
          elif insurance: state = applyInsurance(state, strategy.wantsInsurance?(obs) ?? false)
          elif player: state = applyAction(state, strategy.decide(obs))
        stats.add(state.result)
      after each chunk: maybe post progress (>= every 250 ms); await a macrotask; check cancel
  worker --postMessage{done, result}--> client --> ui renders table
```

Sitting out (bet 0): the round is still dealt with a nominal stake so cards
are consumed and counted, but it is excluded from stats. Not used by POC
strategies (Wong-out is off), so Rory may defer it.

## 3. Folder layout

```
index.html                Play shell (div#app, script src/ui/play.ts)
lab.html                  Lab shell  (div#app, script src/ui/lab.ts)
vite.config.ts            multi-page build -> dist/
tsconfig.json             strict, ES2022, DOM + WebWorker libs, JSON imports
src/
  specs.ts                the only importer of docs/specs/**/*.json        [Bea: done]
  engine/
    types.ts              Card, HouseRules, Hand, Action, RoundState ...    [Bea: done]
    rules.ts              parseHouseRules (reject unknown keys/values)      [Rory]
    hand.ts               evaluateHand, rankKey(card)                       [Rory]
    round.ts              startRound, applyCards, applyInsurance, applyAction [Rory]
    index.ts              re-exports the EngineApi functions                [Rory]
  shoe/
    types.ts              Shoe, SyncShoe, ShoeError, constants              [Bea: done]
    rng.ts                createRng(seed) (mulberry32 or similar)           [Rory]
    local-shoe.ts         createLocalShoe (seeded Fisher-Yates, stacked mode) [Rory]
    api-shoe.ts           createApiShoe (fetch + AbortController 5 s)       [Rory]
    index.ts              re-exports factories                              [Rory]
  strategy/
    types.ts              Strategy, Observation, JSON shapes                [Bea: done]
    count.ts              Hi-Lo counter: observe(card), reset(), snapshot(remaining) [Rory]
    chart.ts              Harper's lookup algorithm + deviation overlay     [Rory]
    basic.ts, mimic-dealer.ts, hilo.ts   the four plugins                   [Rory]
    index.ts              registry: STRATEGIES, getStrategy(id)             [Rory]
  game/
    types.ts              Table, TableSnapshot, TableEvent, CreateTable     [Bea: done]
    table.ts              createTable (Play driver)                         [Rory]
  sim/
    types.ts              SimConfig, SimProgress, SimResult, protocol       [Bea: done]
    stats.ts              accumulator (Welford for SD)                      [Rory]
    runner.ts             runSimulation (pure, chunked)                     [Rory]
    worker.ts             Worker adapter                                    [Rory]
    client.ts             startSimulation (new Worker(new URL(...)))        [Rory]
  ui/
    play.ts, lab.ts       page entries + components, CSS                    [Juno]
tests/                    Quinn's scenario, strategy-verification, sim-sanity tests
src/**/*.test.ts          Rory's unit tests, colocated
```

Vitest's default include picks up both `tests/**` and `src/**/*.test.ts`.
Test files import `describe/it/expect` from `vitest` explicitly (no globals),
so `tsc --noEmit` type-checks them too.

## 4. Public APIs

Types live in the `types.ts` files above. They are the contract and the
compiler checks it. Rory implements each factory with the declared type,
e.g. `export const createTable: CreateTable = async (opts) => { ... }`.

### engine (`src/engine/index.ts`)
```ts
parseHouseRules(raw: unknown): HouseRules           // throws on unknown key / bad value
evaluateHand(cards: readonly Card[]): HandValue
startRound(rules: HouseRules, initialBet: number): RoundState
applyCards(state: RoundState, cards: readonly Card[]): RoundState   // exactly state.needCards cards
applyInsurance(state: RoundState, take: boolean): RoundState
applyAction(state: RoundState, action: Action): RoundState          // illegal -> fallback + event
```
Driver rules: (1) while `needCards > 0`, only `applyCards` is valid. (2) In
phase `insurance`, only `applyInsurance`. (3) In phase `player`, only
`applyAction` for `hands[activeHand]`. Any other call throws (that is a driver
bug, not a strategy bug). Peek, dealer play and settlement happen inside
`applyCards`/`applyAction` automatically.

Counting hook: `state.events` (append-only). `cardVisible` and
`holeRevealed` are the cards to count. The hole card is in
`dealer.cards[1]` from the start, so the UI must draw it face-down until
`dealer.holeRevealed`.

### shoe (`src/shoe/index.ts`)
```ts
createApiShoe({ decks, timeoutMs?, fetchFn? }): Promise<Shoe>
createLocalShoe({ decks, seed, stacked? }): SyncShoe
createRng(seed: number): () => number
ShoeError (code: 'timeout' | 'network' | 'api' | 'exhausted'), API_TIMEOUT_MS = 5000, CARD_BACK_IMAGE
```

### strategy (`src/strategy/index.ts`)
```ts
STRATEGIES: readonly Strategy[]          // basic, mimic-dealer, hilo-basic, hilo-i18 (Should)
getStrategy(id: string): Strategy        // throws on unknown id
createHiLoCounter(): { observe(card): void; reset(): void; snapshot(remainingCards: number): CountSnapshot }
toObservation(state: RoundState, count: CountSnapshot): Observation   // shared by Table and runner
```

### game (`src/game/table.ts`): what Juno calls on Play
```ts
createTable(opts: TableOptions): Promise<Table>
interface Table {
  snapshot(): TableSnapshot
  subscribe(listener: (s: TableSnapshot, e: TableEvent) => void): () => void
  deal(bet: number): Promise<void>
  insurance(take: boolean): Promise<void>
  act(action: Action): Promise<void>
  resetBankroll(): void
}
STARTING_BANKROLL = 1000, MIN_BET = 1, MAX_BET = 100   (in game/types.ts)
```
`TableSnapshot` = `{ round, bankroll, minBet, maxBet, busy, legalActions, canInsure, canDeal, shoe: ShoeInfo, count }`.
Juno enables buttons from `snapshot.legalActions` (engine legal set filtered
by what the bankroll can cover), not from `round.legalActions`. Bankroll is
debited when a stake is placed (deal, double, split, insurance) and credited
with stake + net at settlement.
`TableEvent` = `change | shuffled(reason) | offline(reason) | error(message)`.

### sim (`src/sim/client.ts`): what Juno calls on Lab
```ts
startSimulation(config: SimConfig, onProgress: (p: SimProgress) => void): { result: Promise<SimResult>; cancel(): void }
```
Plus `runSimulation(config, hooks?)` from `src/sim/runner.ts` for headless tests (Quinn).

## 5. Cross-cutting decisions

| Topic | Decision |
|---|---|
| Spec JSON | Imported in place from `docs/specs/` through `src/specs.ts` only (ADR 0008). |
| Units | All money is in units. Play bet 1-100, bankroll starts at 1000. Engine nets scale with `initialBet`. |
| Penetration | From `rules.penetration` (0.75). Reshuffle only at round start (`Shoe.needsShuffle`). |
| API timeout | 5 s per request (`AbortController`). Any `ShoeError` on ApiShoe => Table switches to LocalShoe for the rest of the session, emits `offline`; the UI shows "Offline shoe in use". No automatic switch back. |
| Card images | Both shoes set `image` to `https://deckofcardsapi.com/static/img/<code>.png`. On `<img>` error the UI renders a text face (e.g. "10 of Hearts"). Offline, images fail too, so the text face is the expected offline look. Hole card: `CARD_BACK_IMAGE`, text fallback "Hidden". |
| Count | Driver-owned Hi-Lo counter fed from engine events; passed to strategies in `Observation.count`. Strategies are stateless. |
| RNG | Seeded uint32 PRNG in `shoe/rng.ts`. Same seed + same config => identical `SimResult` (S-07). |
| Edge metric | `edgePerInitial` (net / initial bets, matches Harper's benchmarks) is primary; `edgePerWagered` (net / total wagered, Sterling's wording) shown as a labelled second column. |
| Illegal strategy actions | Engine falls back (double/surrender/split -> hit, other -> stand), logs an event; sim counts `illegalActions`, which QA asserts is 0. |
| Emergency reshuffle | LocalShoe: exact (reshuffle all cards not on the table). ApiShoe: approximation, see ADR 0004. Unreachable with default rules (78 cards left at the cut). |

## 6. ADRs

| # | Decision |
|---|---|
| [0001](adr/0001-stack-vite-typescript-vitest.md) | Vite + TypeScript + Vitest, vanilla DOM, no runtime deps |
| [0002](adr/0002-static-multi-page-site.md) | Static multi-page site: index.html (Play), lab.html (Lab) |
| [0003](adr/0003-pure-engine-driver-pulls-cards.md) | Pure synchronous engine; drivers feed it cards (`needCards`) |
| [0004](adr/0004-shoe-abstraction-sync-fast-path.md) | Shoe interface with SyncShoe fast path; ApiShoe 5 s timeout, LocalShoe fallback |
| [0005](adr/0005-strategy-plugin-contract.md) | Stateless strategy plugins, driver-owned Hi-Lo count, registry by id |
| [0006](adr/0006-simulator-in-web-worker.md) | Chunked, seeded simulator in a Web Worker |
| [0007](adr/0007-netlify-only-no-backend.md) | Netlify-only static hosting, no Functions/Blobs |
| [0008](adr/0008-spec-json-imported-from-docs.md) | Spec JSON imported in place via `src/specs.ts` |
