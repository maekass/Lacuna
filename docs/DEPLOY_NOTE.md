# Deploy note

The browser app and the completion classifier are separate processes.

| Piece                 | Where                 | How it starts                                                                   |
| --------------------- | --------------------- | ------------------------------------------------------------------------------- |
| Next.js product       | Vercel                | `LACUNA_DATA_MODE=static` (`npm run build:ci` pins this)                        |
| Completion classifier | `services/python-api` | Loads `model_registry/completion` and checks each artifact SHA-256 before serve |

`GET /api/health` is the uptime probe. A healthy body has `ok: true` and
`probe: "live"`. `GET /api/health/ready` is a one-shot deploy smoke. Do not
schedule it.

`COMPLETION_SHADOW_LOG=off` disables the completion shadow log in the Python
service. `LACUNA_EVIDENCE_ASK=off` makes the evidence ask route return 503
before it retrieves or logs. Unset `LACUNA_RETRIEVER` leaves the evidence ask
route on `embedding-v1`. Set `LACUNA_RETRIEVER=lexical-v1` to revert that route.
Direct `retrieveEvidence` callers stay on `lexical-v1` unless they pass an
algorithm.

Local check, from a static production build:

```bash
npm run build:ci
npm run start:ci
curl -sS http://127.0.0.1:3000/api/health
```

Expect `ok` true, `dataMode` `static`, and `probe` `live`. `buildSha` is
`VERCEL_GIT_COMMIT_SHA`, so a local start reports null and a Vercel deployment
fills the commit SHA. Roll back a Vercel release from the deployment dashboard.
This note does not promote a production deployment.
