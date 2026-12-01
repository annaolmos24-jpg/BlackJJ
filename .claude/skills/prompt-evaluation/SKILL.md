---
name: prompt-evaluation
description: Evaluates agent and skill prompts against realistic tasks and fixes weaknesses. Use when an agent misbehaves or before relying on a new agent.
metadata:
  owner: meta-agent
---

# Prompt evaluation

1. Write 3–5 realistic test tasks per agent (one edge case, one out-of-lane request).
2. Expected behaviour for each: correct delegation, stays in lane, cites knowledge, uses report format.
3. Run them (via Ace or `claude --agent <name>`), record pass/fail and transcripts' key lines.
4. Fix the smallest thing: description wording (delegation), lane boundaries, missing skill content.
5. Re-run; log results in `knowledge/meta-agent/evals.md`.
