# Multimodal orchestration

`src/lib/ai/orchestration/` runs a mission with a supervised team of agents.
Results are candidates for human review and are never written to
`src/data/dataset.verified.json`. This is a command-line layer with no public
API route.

## Roles

| Role         | Responsibility                                                               |
| ------------ | ---------------------------------------------------------------------------- |
| Orchestrator | Plans tasks, reviews output, retries failures, restaffs, and synthesizes     |
| Team of 20   | One specialist per seat. Members can be fired and replaced                   |
| Advisor      | Counsels the orchestrator before planning and after each round with failures |
| Dream keeper | Holds Dream context, keeps the mission charter, and rejects drifting output  |

The advisor and Dream keeper stand outside the 20 seats and are never fired. The
orchestrator records each piece of counsel as adopted or declined.

## Inputs

A mission accepts up to 12 inputs: text (`.txt`, `.md`), data (`.json`,
`.jsonl`, `.csv`, `.tsv`), images (PNG, JPEG, GIF, WebP), and PDF documents.
Images and PDFs are passed to the model through `generateInferenceObject`. Each
finding must cite input ids. A seat whose profile cannot read an assigned
modality is refilled with one that can.

## Rounds

1. The Dream keeper recalls retained context and fixes the mission charter.
   Mission invariants add to the standing ones in `dream.ts`.
2. The advisor reviews the charter, and the orchestrator plans one task per
   seat.
3. Workers run, up to `concurrency` at a time.
4. Deterministic checks run first. Outputs that cite inputs outside their task,
   read as advice, or quote dollar amounts or NCT ids missing from text-only
   inputs fail immediately.
5. The orchestrator scores each output and the Dream keeper checks alignment.
6. Failed tasks go again with corrections. Output passes at a score of 70 by
   default, and missions stop after 3 rounds.
7. The orchestrator synthesizes accepted results and the Dream keeper checks
   that synthesis.
8. The Dream keeper consolidates lessons for later missions.

If the Dream keeper cannot review a round, the mission halts and those outputs
stay unaccepted.

## Firing and hiring

A worker is fired after 2 failures in a row, after a second integrity breach,
when its smoothed score stays below 55 after 3 attempts, or when the advisor
recommends it and the worker has a current failure. Up to 6 replacements are
allowed per mission.

The replacement is the untried profile with the best observed record across the
team, favoring a different model and any profile the advisor suggested. It
inherits the seat's recent failure notes. Six profiles pair a gateway model with
a working strategy.

Transient errors (timeouts, 429, 5xx) are retried but do not count against a
worker. Credential, billing, and quota errors halt the mission. If every agent
in a round of three or more errors, it is treated as an outage and nobody is
fired. Cancelled work is not retried.

## Commands

```bash
npm run orchestra -- roster
npm run orchestra -- run mission.json --rounds 3 --budget 5
npm run orchestra -- status
```

`run` uses `AI_GATEWAY_API_KEY` or `OPENAI_API_KEY`. The default cost limit is
an estimated $5. Team records, Dream context, and reports are stored in
`.orchestra/`, which is gitignored. Delete that directory to reset.

```json
{
  "id": "coverage-review",
  "objective": "Find where the verified deal table lacks resolvable sources",
  "invariants": ["Do not propose new deal values"],
  "useDataset": true,
  "inputs": [
    { "id": "chart", "path": "coverage.png" },
    { "id": "notes", "text": "Reviewer notes go here." }
  ],
  "tasks": [
    {
      "id": "urls",
      "specialty": "citations",
      "instruction": "List deals without a URL"
    }
  ]
}
```

`tasks` is optional. Without it, all 20 seats get a task. Input paths are
relative to the mission file. `useDataset` adds a read-only view of the verified
deals, whose values are stated in USD millions.

## Assisted mode

`.cursor/skills/agent-orchestration/SKILL.md` lets a coding agent coordinate its
own subagents with the same supervision logic:

```bash
npm run orchestra -- open mission.json --brief dream-brief.json
npm run orchestra -- settle round.json
npm run orchestra -- cancel
```

```json
{
  "outcomes": [
    {
      "taskId": "urls",
      "output": {
        "summary": "Several deals cite a source without a link.",
        "findings": [
          {
            "claim": "Some sources have no URL.",
            "inputIds": ["verified-deals"]
          }
        ],
        "gaps": []
      },
      "evaluation": {
        "score": 80,
        "feedback": "Supported",
        "aligned": true,
        "integrityDetail": "On mission"
      }
    }
  ],
  "advice": {
    "summary": "Continue",
    "risks": [],
    "guidance": [],
    "fire": [],
    "hire": [],
    "stop": false
  },
  "lessons": [
    { "topic": "Citations", "lesson": "Check for a link in every source." }
  ]
}
```

For a failed subagent, send `"error": { "kind": "error", "detail": "..." }` in
place of `output` and `evaluation`. `kind` is `error`, `transient`, `systemic`,
or `aborted`.
