# ProcessMap AI prototype

## What this adds

This prototype covers the core Week 1 and Week 2 product plan and selected Week 3 items. The start screen offers three ways to begin: notes, a short description, or a real editable template. The editor has labelled tools, a guided decision builder, a readiness check, and a closed by default More details section. A compact header menu and a full width consent notice make the main choices easier to scan. It also includes notes to diagram drafting, editable AI proposals with approval and undo, consent controls, a Gemini server, request limits, usage cost records, and a manual comparison dataset.

Process models remain in browser local storage. The Node service receives submitted notes or a process model only when an AI action is requested. It stores no note or generated output. After explicit analytics consent, content free event names and enumerated properties remain in browser storage for up to 90 days. They are not sent to a server.

## Full cycle status

- Week 1 research and usability recommendations are documented in the accompanying research and plan document. The simplified start flow, compact menu, labelled tools, guided decision setup and progressive disclosure implement the first usability improvements.
- Week 2 drafting, prompts, proposals, approvals, undo, diagram editing, consent checks and limits are implemented.
- Week 3 has consent based local analytics, a browser scoped dashboard, source and device categories, first action and template counts, process start and completion counts, enquiry counts, local CSV export, visitor scoped AI cost estimates and automated unit tests. Production authentication, security review, and central analytics remain incomplete.
- Week 4 external testing, launch preparation, and post launch usage review require real reviewers, a deployed service, and an approved legal and operational process. They have not been completed by this local prototype.

The app is still an internal prototype. Do not treat the browser scoped analytics view as an organization dashboard or the policy text as legal approval. The compact navigation and consent bar have been visually checked in the local desktop browser. The start screen displays three choices and requires consent before AI submission.

## Run locally

1. Use Node.js 20 or newer.
2. Install dependencies with `npm install`.
3. Copy `.env.example` to `.env`.
4. Set `GEMINI_API_KEY` on the server. The default model is `gemini-3.5-flash-lite`. Paid service requires active billing and `GEMINI_BILLING_CONFIRMED=true`. For local fictional-data checks only, `GEMINI_ALLOW_FREE_TIER_TEST=true` enables Gemini 3.5 Flash-Lite or Gemini 3.8 Flash without billing. Google's free tier may use prompts and replies to improve its products. Never use confidential notes in this mode.
5. Run `npm run dev`.
6. Open the Vite address printed in the terminal. Vite sends `/api` requests to the local Node service on port 8787.

The service can start without a key, but AI requests return a clear setup message. A real AI request and the benchmark script incur paid provider usage.

## Environment settings

| Variable | Default | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | empty | Server only Gemini API key |
| `GEMINI_BILLING_CONFIRMED` | `false` | Set to `true` only after confirming active billing for the key's project |
| `GEMINI_ALLOW_FREE_TIER_TEST` | `false` | Local non production testing only with fictional data and Gemini 3.5 Flash Lite or 3.8 Flash |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Model name |
| `PORT` | `8787` | API server port |
| `AI_MONTHLY_BUDGET_USD` | `25` | Required global monthly spend stop |
| `AI_FREE_REQUESTS` | `5` | Free requests per anonymous browser token |
| `AI_DAILY_VISITOR_LIMIT` | `20` | Daily request cap per browser token |
| `AI_DAILY_IP_LIMIT` | `80` | Daily request cap per hashed address |
| `AI_MAX_INPUT_CHARS` | `60000` | Maximum submitted text length |
| `AI_MAX_OUTPUT_TOKENS` | `6000` | Maximum provider output tokens |
| `AI_USAGE_RETENTION_DAYS` | `90` | Usage ledger retention |
| `AI_CONSENT_RETENTION_DAYS` | `365` | Consent record retention |
| `AI_DATA_DIR` | `server/data` | Server side ledger location |
| `AI_HASH_SECRET` | random for each server start | Secret used to hash network addresses for the daily limit |
| `AI_TRUST_PROXY` | `false` | Trust `X-Forwarded-For` only behind a proxy that overwrites the header |

Do not commit `.env` or `server/data`. Set a strong stable `AI_HASH_SECRET` for deployment. Configure a trusted reverse proxy explicitly before setting `AI_TRUST_PROXY=true`.

The per request cost uses provider token metadata and prices in `server/config.ts`. Output token totals include reported thinking tokens. Google lists Gemini 3.5 Flash Lite at $0.30 per million input tokens and $2.50 per million output tokens including thinking. Its exact model ID is `gemini-3.5-flash-lite`. Google's free tier has no token charge but may use prompts and replies to improve products. Paid tier prices are recorded as estimated cost in either mode.

## API

| Route | Purpose |
| --- | --- |
| `POST /api/consent` | Record or revoke current terms acceptance |
| `POST /api/generate` | Convert notes into a validated process draft |
| `POST /api/suggest` | Return structured proposals for a process |
| `GET /api/usage` | Return request count for a visitor token |

Every generation and suggestion request must include the same anonymous browser token and current terms version accepted by `/api/consent`. The server rejects missing or outdated consent. Six workflow prompt files are in `server/prompts`.

For long input, the server splits the transcript into chunks, extracts draft segments, de duplicates steps, merges links, runs a final model pass and applies schema and graph validation. The client then builds normal ProcessMap nodes. Missing times, costs and people stay unknown.

AI proposals are previews. Each item can be accepted or rejected. A batch acceptance records one undo checkpoint. Analysis can create a Proposed copy before the user reviews and accepts suggested changes.

## Safety and data handling

Each usage record contains only input token count, output token count, estimated cost, timestamp, anonymous visitor token and terms version. Notes, process labels, quotes, outputs and raw IP addresses are not written to the request ledger. A one way hash of the address is held in server memory for daily abuse limits only.

Usage rows are pruned after 90 days and consent records after 365 days. Revoking consent removes its server record. Browser process data remains until cleared or reset by the user.

The five request free limit and daily visitor limits can be bypassed by clearing or changing browser identity or network access. The persistent monthly budget is mandatory and applies across visitors. The IP counter is in memory and resets when the server restarts. For production, move limit counters and consent to a durable database, rate limit at the edge, protect the API against abuse, and keep the monthly budget alert and stop active.

The local test may use Google's free Gemini service, whose terms say content may be used to improve Google products. Paid API prompts and replies are handled under different terms. Review the provider terms and the ProcessMap privacy and terms copy with counsel before public launch. Do not submit confidential or personal information in free tier tests. The app restricts AI use to people aged 18 or older.

## Benchmark

`npm run benchmark:ai` runs 20 fictional cases: short notes, incomplete notes, long notes, and Urdu English mixed notes. It writes a CSV under `data` with ProcessMap output, token counts, estimated costs, and blank Claude and ChatGPT columns for direct comparison and manual scoring. Claude and ChatGPT credentials are not configured in this environment, so comparative results require those providers and manual scoring.

The benchmark file is excluded from version control. Compare ProcessMap against Claude and ChatGPT directly using the same fictional inputs. Have reviewers rate step accuracy, groundedness, decision accuracy and editing effort. Do not use confidential process notes in the benchmark.

## Test and build commands

```powershell
npx vitest run
npx tsc --noEmit
npm run build
```

## Trello research and scope

No Trello connection is implemented in this Week 2 change. Atlassian's current Developer Terms cover API use and refer to additional terms for Trello Apps. They require following developer guidelines, may impose call limits, and prohibit unapproved competitive analysis or performance benchmarking. Atlassian's trademark guidance permits accurate compatibility references under conditions, while logos must be official and unmodified. Marketplace publication has a separate partner agreement. Legal review is still needed before marketing a ProcessMap Trello integration or using Trello logos. See [Atlassian Developer Terms](https://developer.atlassian.com/platform/marketplace/atlassian-developer-terms/), [Atlassian Trademark Guidelines](https://www.atlassian.com/legal/trademark), and [Trello trademark guidance](https://support.atlassian.com/trello/docs/trellos-trademark/).

## Known gaps before production

- There are no accounts, server saved processes, sharing, OAuth or role based access control.
- This API prototype has no durable database, deployment secrets manager, production authentication or persistent daily IP counter.
- Usage analytics require consent and remain local in browser storage for up to 90 days. The dashboard shows only the current browser. There is no central analytics collection, organization dashboard or monthly review process.
- Terms and privacy wording are draft text pending legal review. Google API data handling and regional availability need a deployment review.
- No Trello, Google Workspace, Zapier or n8n style automation integration is included. An automation builder requires a separate design, OAuth scopes, credential vault, execution isolation, permissions and audit logging.
- AI outputs still need human checking. The current benchmark records a review sheet but has not produced a Claude or ChatGPT comparison or human quality scores.
- Free tier usage is not suitable for confidential content. The actual model key is on Google's free tier unless billing is enabled in its project.
