# Agent Roster — Blackjack Strategy Lab

Eleven Claude Code subagents and 54 skills, built to the Claude Code docs on
[subagents](https://code.claude.com/docs/en/sub-agents) and
[skills](https://code.claude.com/docs/en/skills).

## How to talk to the team
- **Talk to Ace (default):** start Claude Code in this repo. `.claude/settings.json`
  sets `"agent": "orchestrator"`, so every session starts as Ace, who delegates
  to the others.
- **Talk to one specialist directly:** run this from the repo folder:
  ```bash
  claude --agent blackjack-strategy-expert
  ```
- **Ask Ace to bring someone in:** e.g. "Ace, have Harper explain true count."

## The team
| Agent file | Name | Personality | Role | Skills |
|---|---|---|---|---|
| orchestrator | **Ace** | Calm, decisive pit boss | Your single point of contact; plans, delegates, integrates | task-breakdown, agent-routing, handoff-brief, scope-guard, progress-report, integration-review |
| product-owner | **Sterling** | Practical, hates scope creep | Scope, stories, metrics, roadmap | poc-scoping, user-stories, success-metrics, prioritization, roadmap |
| blackjack-rules-expert | **Dot** | 30-year dealer, stickler for rules | Rules spec and game correctness | rules-spec, hand-evaluation, dealer-logic, payout-rules, scenario-cases |
| blackjack-strategy-expert | **Harper** | Ex-math teacher, advantage player | Techniques and benchmarks | basic-strategy-tables, card-counting, bet-spreads, strategy-deviations, ev-benchmarks |
| architect | **Bea** | Economical, prefers boring tech | Design and interfaces | system-design, shoe-interface, strategy-plugin-contract, tech-stack-selection, adr-writing |
| engine-developer | **Rory** | Energetic, test-first | Engine, shoes, API client, simulator | engine-implementation, seeded-rng, simulation-runner, stats-aggregation, api-client |
| frontend-developer | **Juno** | Detail-oriented, a11y-strict | Table and lab UI | game-table-ui, lab-ui, results-charts, state-management, accessibility |
| ux-designer | **Iris** | Gentle, user-obsessed | Flows and visual design (optional) | ux-flows, visual-design, usability-review |
| netlify-expert | **Nettie** | Upbeat, careful with production | Netlify-only deployment | netlify-config, deploy-pipeline, netlify-cli, netlify-functions, netlify-blobs, env-and-domains |
| qa-engineer | **Quinn** | Skeptical, methodical, kind | Tests and verification | unit-testing, strategy-verification, simulation-sanity, e2e-testing, deploy-smoke-test |
| meta-agent | **Echo** | Reflective coach | Builds and improves agents and skills | agent-authoring, skill-authoring, prompt-evaluation, retrospective |

## How it's wired
```
You ──► Ace (main session agent, .claude/settings.json)
         │  tools: Agent(<the 10 specialists>) — Ace can only call the team
         ├─► Sterling → Dot + Harper → Bea → Rory + Juno (+ Iris) → Quinn → Nettie
         └─► Echo (after milestones: retrospective, agent/skill fixes)
```
- **Agents:** `.claude/agents/<name>.md`, with personality and role in the body
  and `skills:` preloaded in full at startup.
- **Skills:** `.claude/skills/<skill>/SKILL.md`. Each records its owner in
  `metadata.owner`. You can also run any skill yourself with `/<skill-name>`.
- **Knowledge:** `knowledge/<agent>/` per agent, plus `knowledge/shared/`. Every
  agent reads `INDEX.md` there before work and logs lessons in `learnings.md`.
- **Hub and spoke:** specialists don't have the Agent tool, so all
  coordination goes through Ace.
- **Shared rules:** `CLAUDE.md` loads for every agent.

## Adding knowledge to an agent
1. Put a markdown or text file in `knowledge/<agent>/`, e.g.
   `knowledge/blackjack-strategy-expert/my-bet-spread.md`.
2. Add one line for it in that folder's `INDEX.md`.
3. Commit it. The agent reads it on its next task.
