# Roadmap — BlackJJ Strategy Lab (first draft, 2026-12-01)

Netlify-only throughout. If a backend is ever needed, use Netlify Functions and
Netlify Blobs; nothing else.

## Now — POC (today)
| Item | Value | Depends on | Size |
|---|---|---|---|
| Play screen, 6-deck API shoe + offline fallback | Practice real hands in the browser | Rules spec (Dot) | M |
| Lab screen, Web Worker sim, seeded runs | Compare strategies in seconds, reproducibly | Shared engine (Rory) | M |
| Basic strategy, mimic-the-dealer, Hi-Lo 1–8 spread | Bad / good / counting baselines side by side | Strategy spec (Harper) | M |
| Hi-Lo + Illustrious 18 (Should) | Shows what deviations add | Hi-Lo strategy | S |
| Static build ready for manual Netlify deploy | Use it from anywhere | Build (Bea, Nettie) | S |

## Next — after the POC proves out
| Item | Value | Depends on | Size |
|---|---|---|---|
| Rule-variant pickers (H17/S17, 3:2 vs 6:5, DAS, surrender, deck count) | See how rules change the edge | Engine reads rules as config | M |
| Penetration and bet-spread sweeps | Find the spread/penetration that matters | Lab runs in batches | M |
| Results chart (edge with error bars; bankroll over time) | Faster reading than a table | Results table | S |
| More counting systems (KO, Hi-Opt II, Omega II) | Compare counts, not just strategies | Strategy plug-in contract | M |
| Saved runs in the browser (localStorage) and CSV export | Keep and compare past experiments | Seeded runs | S |
| Risk of ruin / bankroll metrics | Know if a spread is survivable | Stats module | M |

## Later — only if the owner wants it
| Item | Value | Depends on | Size |
|---|---|---|---|
| Training / drill mode (basic-strategy flashcards, count drills) | Practise decisions, not just watch | Strategy tables | M |
| Mistake feedback on the Play screen ("basic strategy says Double") | Learn while playing | Strategy module in Play | S |
| Shareable result links | Show results to others | Netlify Blobs or URL-encoded runs | M |
| Accounts and synced history | Use across devices | Netlify Identity/Functions/Blobs; Ace approval needed | L |
| Mobile-first layout and polish | Play on the phone | UX pass (Iris) | M |
