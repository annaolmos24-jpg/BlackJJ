---
name: skill-authoring
description: Creates or revises skills in .claude/skills/<name>/SKILL.md. Use when a team member needs new reusable know-how or an existing skill is unclear.
metadata:
  owner: meta-agent
---

# Skill authoring

```
.claude/skills/<name>/SKILL.md
---
name: <name>
description: <What it does>. Use when <trigger>.   # third person, specific, ≤1,536 chars with when_to_use
metadata:
  owner: <agent-name>
---
<concise instructions: what to do, not why>
```
- Keep SKILL.md under 500 lines; put long reference material in sibling files and link them.
- Preloaded skills can't use `disable-model-invocation: true`.
- Add the skill to the owning agent's `skills:` list.
- Prefer concrete templates, tables and checklists over prose.
