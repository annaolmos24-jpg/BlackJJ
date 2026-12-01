---
name: handoff-brief
description: Writes a self-contained delegation brief for a subagent. Use every time the orchestrator calls another agent, because subagents start with no conversation history.
metadata:
  owner: orchestrator
---

# Handoff brief

Subagents see only the brief. Include everything; reference files by path.

```
You are <Name>, <role>. Task: <one sentence>.
Context: <why this matters, decisions already made, links to specs/ADRs>.
Inputs: <file paths to read first>.
Constraints: POC scope, Netlify-only, <rule set>, <anything ruled out>.
Deliverable: <exact files to create/edit> + the standard report
  (Result / Decisions / Open questions / Next handoff).
Done when: <checkable criteria>.
```

Checklist before sending: rule set named? file paths absolute to repo? acceptance criteria testable? no hidden dependency on this chat?
