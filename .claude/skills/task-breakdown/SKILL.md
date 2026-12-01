---
name: task-breakdown
description: Splits a user goal into small, ordered tasks with dependencies and owners. Use when the orchestrator receives a new request or milestone.
metadata:
  owner: orchestrator
---

# Task breakdown

1. Restate the goal in one sentence and the definition of done.
2. List tasks as verb-first items small enough for one agent in one sitting.
3. For each task record: owner agent, inputs (files/specs), output (file path), depends-on.
4. Mark tasks with no dependencies as parallelizable.
5. Flag decisions only the user can make; batch them into one question.
6. Save the plan to `knowledge/orchestrator/current-plan.md` as a checklist.

Template:
```
Goal: ...
Done when: ...
| # | Task | Owner | Depends on | Output |
```
