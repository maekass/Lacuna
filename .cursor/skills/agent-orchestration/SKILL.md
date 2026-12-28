---
name: agent-orchestration
description: >-
  Supervise a team of 20 subagents with an advisor and a Dream keeper that holds
  mission context. Use when the user asks for a swarm, a supervised subagent
  team, retrying failed subagents, or firing and rehiring underperforming agents.
---

# Agent orchestration

Follow the protocol in `docs/ORCHESTRATION.md`. The `npm run orchestra` CLI
keeps the team record and Dream context in `.orchestra/`.

## Roles

- You are the orchestrator. You assign work and make every decision.
- Start one advisor subagent. Ask it for counsel before planning and after each
  round. It does not assign work itself.
- Start one Dream keeper subagent. Give it the mission charter and retained
  Dream memory, and have it judge whether each result stays on the mission.
- Run the team of 20 from the roster printed by `npm run orchestra -- roster`.

## Loop

1. Write a mission file with the objective, invariants, and inputs (text, data,
   images, or PDFs). Do not let agents edit `dataset.verified.json` directly.
2. Read `npm run orchestra -- status`, give the saved Dream memory to the Dream
   keeper, and save its brief as JSON with `brief` and `watchFor`.
3. Run `npm run orchestra -- open mission.json --brief brief.json`.
4. Launch one subagent per assignment, a few at a time. Pass the printed brief,
   strategy, coaching, and the listed input files.
5. Score each result from 0 to 100 and attach the Dream keeper's verdict.
6. Collect the advisor's counsel and run
   `npm run orchestra -- settle round.json`.
7. Replace any fired subagent with a new one using the hired profile, and run
   only the assignments that come back for the next round.
8. On the final round include `lessons` so the Dream keeper's context carries
   into the next mission.

Report errors honestly with `error.kind`. Use `systemic` for credential or
spend-limit failures and `aborted` for work the user stopped, so neither leads
to retries or dismissals. Tell the user what passed, what failed, and who was
replaced.
