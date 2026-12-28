# Uptime monitoring

**Use `GET /api/health` for all recurring uptime checks.** Do not poll
`/api/health/ready` on a schedule.

| Endpoint                | Use for                                                               |
| ----------------------- | --------------------------------------------------------------------- |
| `GET /api/health`       | **Uptime / synthetics / load balancers** (every 1–5 min is fine)      |
| `GET /api/health/ready` | **Deploy smoke only** (after release or migration; manual or CI once) |

## Production URL

```text
https://lacuna-maekass.vercel.app/api/health
```

## Expected response

HTTP **200** and JSON:

```json
{
  "ok": true,
  "service": "lacuna",
  "probe": "live",
  "version": "0.1.0",
  "dataMode": "static",
  "timestamp": "2026-06-04T12:00:00.000Z",
  "buildSha": "…"
}
```

Assert: `ok === true` and `probe === "live"`. Do **not** require
`checks.dataset` — that field exists only on `/api/health/ready`.

## Why not `/api/health/ready`?

Readiness loads and validates the full dataset (and may query Postgres in db
mode). Running it every 30–60s wastes CPU, DB connections, and serverless
invocations without improving uptime signal. Liveness answers: “Is the app
process up?”

Readiness returns 503 when the dataset fails validation, an enabled variant
store is down, or a configured `DATABASE_URL` cannot be reached. The System
Health panel on `/intelligence` calls this probe once when opened and again on
Refresh, and does not poll it.

## Provider examples

### curl (cron on a bastion or CI smoke)

Check status first (401 usually means Deployment Protection, not a bad URL):

```bash
curl -sS -o /dev/null -w "%{http_code}\n" "https://lacuna-maekass.vercel.app/api/health"
```

When production returns 200:

```bash
curl -sf "https://lacuna-maekass.vercel.app/api/health" | jq -e '.ok == true and .probe == "live"'
```

Local dev (with `npm run dev` running):

```bash
LACUNA_MONITOR_URL=http://localhost:3000 npm run monitor:liveness
```

With Vercel automation bypass (Settings → Deployment Protection → Protection
Bypass for Automation):

```bash
VERCEL_PROTECTION_BYPASS='your-secret' npm run monitor:liveness
```

### Datadog Synthetic (API test)

- **Method:** GET
- **URL:** `https://lacuna-maekass.vercel.app/api/health`
- **Assertion:** status code 200, body contains `"probe":"live"` (or JSON path
  `$.ok` equals `true`)
- **Interval:** 5m (or 1m if you need fast detection)
- **Tag:** `lacuna`, `liveness` (not `readiness`)

Repository workflow
[`.github/workflows/datadog-synthetics.yml`](../.github/workflows/datadog-synthetics.yml)
runs tests tagged in Datadog when `DD_API_KEY` / `DD_APP_KEY` are set; if those
secrets are missing the job succeeds and skips the Datadog action. Ensure those
tests target `/api/health`, not `/ready`.

## Three signals

| Signal               | Where                                               | Failure                                                             |
| -------------------- | --------------------------------------------------- | ------------------------------------------------------------------- |
| Liveness             | `GET /api/health` (`ok`, `probe: live`)             | Datadog synthetics, when keys are present. Not `/api/health/ready`. |
| Completion drift     | `.github/workflows/completion-drift.yml`            | PSI above 0.20 against the training reference.                      |
| Shadow-log integrity | same weekly workflow, `npm run ml:ct:shadow:verify` | Exit 1 when the hash chain breaks. No ClinicalTrials.gov fetch.     |

### UptimeRobot / Better Stack / Pingdom

- Monitor type: HTTP(s)
- URL: `https://lacuna-maekass.vercel.app/api/health`
- Keyword (optional): `"probe":"live"` or `"ok":true`
- Interval: 5 minutes

### Vercel Deployment Protection

If the project uses
[Vercel Deployment Protection](https://vercel.com/docs/security/deployment-protection),
external monitors will get **401** HTML unless you:

- Add a **Protection Bypass for Automation** secret and pass it as
  `x-vercel-protection-bypass` on monitor requests, or
- Exempt `/api/health` from protection (recommended for public liveness).

After merge, confirm: `curl -sS https://lacuna-maekass.vercel.app/api/health`
returns JSON with `"probe":"live"`, not an SSO redirect.

### Vercel (external)

Vercel does not ship uptime polling. Use Datadog, Better Stack, or UptimeRobot
against `/api/health` as above.

## After deploy (one-time readiness)

```bash
curl -sf "https://lacuna-maekass.vercel.app/api/health/ready" | jq .
```

Run once after env changes, `db:migrate`, or `db:import` — not on the same
schedule as uptime. In `static` data mode, readiness stays 200 even if a
leftover `DATABASE_URL` cannot be reached; `checks.database` still records the
ping.

## Related

- [INFRASTRUCTURE.md](./INFRASTRUCTURE.md) — full ops map
- [PERFORMANCE.md](./PERFORMANCE.md) — probe design rationale
