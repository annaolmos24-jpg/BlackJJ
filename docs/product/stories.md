# User Stories — BlackJJ POC (first draft, 2026-12-01)

Rule wording defers to Dot (`docs/specs/rules/`); strategy wording defers to
Harper (`docs/specs/strategy/`). Where a story says "per the rules spec" or
"per the strategy spec", Quinn checks against those files.

| ID | Story | Priority | Size |
|---|---|---|---|
| S-01 | Play a hand | Must | M |
| S-02 | Make all player decisions | Must | M |
| S-03 | Settle and track bankroll | Must | S |
| S-04 | Keep playing when the API is down | Must | S |
| S-05 | Run a simulation without freezing the page | Must | M |
| S-06 | Compare core strategies | Must | M |
| S-07 | Reproduce a run | Must | S |
| S-08 | Deploy the site | Must | S |
| S-09 | Add Illustrious 18 to the comparison | Should | M |
| S-10 | See the count while I play | Should | S |

### S-01 Play a hand
As the player, I want to be dealt a hand from a 6-deck shoe so that I can practice.
- Given the Play screen has loaded, when I place a bet and press Deal, then I get 2 face-up cards and the dealer gets 1 face-up and 1 face-down card, dealt in order player, dealer, player, dealer.
- Given cards come from the API, then each card shows its API image, and the hole card shows the card back until the dealer's turn.
- Given cards remaining fall below the cut card (per the rules spec), when the current round ends, then the shoe is reshuffled before the next deal and a "Shoe shuffled" message appears.
- Given either side has a natural, then the hand ends as the rules spec says (including dealer peek, if used).
Priority: Must | Size: M | Owner hints: Rory, Juno

### S-02 Make all player decisions
As the player, I want Hit, Stand, Double and Split so that I can play real basic strategy.
- Given it is my turn, then only the actions legal for my hand (per the rules spec) are enabled.
- Given I press Hit, then I get one card; given my total goes over 21, then my hand busts and my turn on that hand ends.
- Given I hold a pair, when I press Split, then I get two hands, each gets a second card, and I play them one at a time.
- Given I press Double, then my bet doubles, I get exactly one card, and my turn on that hand ends.
- Given my turn is over and at least one hand is not bust, then the dealer reveals the hole card and draws per the rules spec (S17 or H17).
Priority: Must | Size: M | Owner hints: Rory, Juno

### S-03 Settle and track bankroll
As the player, I want my bankroll updated after each round so that I know how I am doing.
- Given a round ends, then each hand is shown as Win, Lose, Push, or Blackjack, and the bankroll changes by the payout in the rules spec (blackjack pays 3:2 unless Dot says otherwise).
- Given my bankroll is less than the minimum bet, then Deal is disabled and a "Reset bankroll" button is shown.
Priority: Must | Size: S | Owner hints: Rory, Juno

### S-04 Keep playing when the API is down
As the player, I want the game to keep working offline so that a flaky free API does not block me.
- Given the API fails or times out (time limit set by Bea), when I start or continue a shoe, then the game switches to the local shoe and shows "Offline shoe in use".
- Given the local shoe is in use, then cards still render (local images or a text card face) and all of S-01 to S-03 still pass.
Priority: Must | Size: S | Owner hints: Rory, Juno

### S-05 Run a simulation without freezing the page
As the experimenter, I want to simulate many hands in the background so that I get results fast.
- Given the Lab screen, when I choose a number of hands (at least 10k, 100k, 1M) and press Run, then the sim runs in a Web Worker and makes no network calls.
- Given a run is in progress, then a progress indicator updates at least once per second and the page stays scrollable and clickable.
- Given a run is in progress, when I press Cancel, then it stops within 1 second and shows partial results marked "cancelled".
Priority: Must | Size: M | Owner hints: Rory, Juno

### S-06 Compare core strategies
As the experimenter, I want to run basic strategy, mimic-the-dealer and Hi-Lo with a 1–8 spread side by side so that I can see which is best.
- Given I select one or more strategies and press Run, then each strategy plays the same number of hands under the same house rules.
- Given a run finishes, then a table shows per strategy: hands played, total units wagered, net units, edge % (net / wagered), and standard error.
- Given Hi-Lo is selected, then bets follow the 1–8 spread keyed to true count as in the strategy spec, and the table also shows average bet.
- Given ≥1M hands of basic strategy, then the edge falls inside Harper's benchmark range; mimic-the-dealer is clearly worse than basic strategy.
Priority: Must | Size: M | Owner hints: Rory, Juno, Harper (benchmarks)

### S-07 Reproduce a run
As the experimenter, I want to set a seed so that I can rerun and check a result.
- Given I enter a seed and run the same strategies and hand count twice, then both result tables are identical.
- Given I leave the seed blank, then a random seed is used and shown with the results.
Priority: Must | Size: S | Owner hints: Rory

### S-08 Deploy the site
As the owner, I want a static build I can drop on Netlify so that I can use the lab anywhere.
- Given a clean checkout, when I run the build command in `docs/deploy.md`, then it produces a static folder with no server code.
- Given that folder is deployed to Netlify, then both Play and Lab load and the Play screen can reach the Deck of Cards API.
Priority: Must | Size: S | Owner hints: Nettie, Bea

### S-09 Add Illustrious 18 to the comparison
As the experimenter, I want Hi-Lo + Illustrious 18 as a fourth strategy so that I can see what deviations add.
- Given I select "Hi-Lo + I18", then plays deviate from basic strategy at the true-count indices in the strategy spec, with the same 1–8 spread.
- Given a ≥1M-hand run with a fixed seed, then its result appears in the same table as S-06.
Priority: Should | Size: M | Owner hints: Rory, Harper

### S-10 See the count while I play
As the player, I want an optional running and true count display so that I can check my own counting.
- Given the count toggle is on, then running count and true count (running count / decks remaining) update after every visible card, per Hi-Lo values.
- Given the shoe is reshuffled, then the running count resets to 0. Given the toggle is off, no count is shown.
Priority: Should | Size: S | Owner hints: Juno, Rory
