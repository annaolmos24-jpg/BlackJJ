---
name: agent-authoring
description: Creates or revises Claude Code subagent definitions in .claude/agents/. Use when adding a team member or changing an agent's role, tools or personality.
metadata:
  owner: meta-agent
---

# Agent authoring

File `.claude/agents/<name>.md`:
```
---
name: kebab-case-name          # required, unique, no ':'
description: <Name>, the <role>. Use for <specific triggers>.   # required; drives delegation
tools: Read, Write, Edit, Glob, Grep[, Bash]   # least privilege
model: inherit
color: <red|blue|green|yellow|purple|orange|pink|cyan>
skills:                         # preloaded in full at startup
  - skill-name
---
# <Name> — <Role>
## Personality ...
## Role ...
## Your knowledge folder ... (knowledge/<name>/)
## How you report back ...
```
Checklist: description says *when* to use it; tools minimal; one clear lane; knowledge folder created with INDEX.md and learnings.md; added to Ace's `tools: Agent(...)` allowlist and team table; roster doc updated.
