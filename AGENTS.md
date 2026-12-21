# Agent guide

## Purpose and scope

This repository contains two user flows in one React frontend: flashcard decks
and an NGD CRM helper for partners, products, sales totals, and reports. The API
is an ASP.NET application hosted as an AWS Lambda ZIP deployment.

Repository: https://github.com/alex-1244/flashcards (production branch: `main`).
Local checkout: `/home/alext/Projects/flashcards`.

An additional ARM64 Pi/Portainer deployment for the CRM helper is defined under
`deploy/pi/`; see its README for build, private configuration, verification and
rollback. Its intended hostname is `crm.attools.pp.ua`, behind the existing
family Cloudflare Access policy. Pi builds use `VITE_API_BASE_URL=/api` and a
same-origin reverse proxy; AWS hosting retains its existing API default. Source
pushes do not deploy the Pi. Infrastructure inventory belongs in the separate
private `attools-infra` repository. Never copy Pi secrets into this repository.

Start with this file before investigating production. Keep it and the operations
runbook current when hosting, routes, or deployment procedures change.
See [docs/operations.md](docs/operations.md) for infrastructure, deployment,
verification, and the December 2026 investigation findings.

## Source map

- `frontend/src/main.tsx`: React Router routes.
- `frontend/src/apiConfig.tsx`: development and production API addresses.
- `frontend/src/Frontpage/`: deck index; `App.tsx`, `Deck/`, `Flashcard/`: deck UI.
- `frontend/src/Ngd/`: CRM login, token storage, partners, product reports.
- `frontend/src/Ngd/CrmLayout.tsx`, `Crm.css`: Ukrainian, light CRM layout,
  scoped independently of the flashcard UI. `reportPeriod.ts` selects Kyiv-time
  report defaults: days 1–5 use the full previous month, otherwise month-to-date.
  `ReportPeriodFields.tsx` labels the end date as inclusive; do not add tomorrow
  to the analytics date range. Brand search/date filters persist in URL params.
- `backend/Flashcards/Program.cs`: HTTP API Lambda integration, CORS, services.
- `backend/Flashcards/Controllers/Frontpage/`: JsonBin-backed flashcards.
- `backend/Flashcards/Controllers/KeyCrmReports/`: CRM API and report generation.
- `backend/Flashcards/aws-lambda-tools-defaults.json`: deployment
  settings for .NET 10 in Ireland.

## Local development and validation

Frontend (Node.js 22 and npm required; see `frontend/.nvmrc`):

```bash
cd frontend
npm ci
npm run dev
```

Use the URL printed by Vite. Development API requests go to
`http://localhost:5244`. Validate frontend changes with `npm run build`.
`npm run preview` previews the production build and therefore uses the live API.

Backend (the checked-in project requires the .NET 10 SDK):

```bash
dotnet restore backend/Flashcards.sln
dotnet build backend/Flashcards.sln
dotnet run --project backend/Flashcards --launch-profile Flashcards
```

The launch profile sets `Development` and AWS profile `personal`. HTTP port is
5244; HTTPS is 7281; Swagger is enabled only in development. Configure local
secrets as described in the runbook. Run `dotnet test backend/Flashcards.sln -c Release` for the backend regression
suite. There is no frontend test script. Verify the specific changed flow; avoid sending
production report emails as a smoke test.

## Production shortcuts

- CRM login: https://main.d3fyugfo19ojnj.amplifyapp.com/ngd/login/
- Partner list: https://main.d3fyugfo19ojnj.amplifyapp.com/ngd/partners/
- Deck index: https://main.d3fyugfo19ojnj.amplifyapp.com/
- Example deck: https://main.d3fyugfo19ojnj.amplifyapp.com/650195ebd972192679c2d749/
- API: https://hp7nr7ovbmqe42ognx7wbnjncu0hzkba.lambda-url.eu-west-1.on.aws/

## Working rules

- Inspect before changing production. Read-only diagnosis is the default;
  deploying, changing IAM/DNS, or sending reports must be within the user's task.
- Do not assume a push is harmless: `main` is connected to Amplify. Check its
  current automatic build setting before pushing.
- Do not copy CRM passwords, API keys, tokens, SMTP passwords, cookies, browser
  profiles, or AWS credentials into documentation, commits, or tool output.
- The project and deployment defaults target .NET 10. The live Lambda was
  upgraded to .NET 10 on 2026-12-02; a source push does not deploy the backend.
- `amplify.yml` builds only the frontend with Node 22. The Amplify build image
  must be Amazon Linux 2023; Amazon Linux 2 is too old for Node 22.
- Production may run an older commit than `main`; check the Amplify deployment
  history and Lambda configuration rather than inferring live behavior from HEAD.
- CRM tokens are stored under `TOKEN_CACHE` in browser localStorage with a
  one-day client expiration. Never dump localStorage while diagnosing login.
- Some nominally HTTP read routes retrieve CRM tokens. Use harmless deck/index
  endpoints for unauthenticated health checks, not `/keycrm/token`.

## Deploying the frontend

Pushing `main` to GitHub automatically builds and deploys the frontend through
Amplify app `d3fyugfo19ojnj` in `eu-west-1` (auto-build Enabled). This **does not
deploy the API**. Root `amplify.yml` selects Node 22, runs npm in `frontend/`, and
publishes `frontend/dist/`. Amplify's build image must be Amazon Linux 2023.

Before pushing frontend changes:

```bash
cd frontend
npm ci
npm run build
```

Use Node 22 (`.nvmrc`). After pushing, monitor the existing Amplify `main`
deployment until Deployed, then verify the deck index, a deck deep link, and
`/ngd/login` against the new bundle. Deployment 29 successfully shipped the
Node/build-image repair on 2026-12-02. Documentation-only commits can include
`[skip-cd]` to avoid an unnecessary frontend deployment.

## Deploying the backend

The live function `flashcads-lambda-api` in `eu-west-1` now runs **dotnet10**,
handler `Flashcards`, architecture `x86_64`. It is a framework-dependent ZIP
application, not an ECR/container deployment. Source changes need a separate
Lambda deployment, regardless of GitHub/Amplify status.

Prerequisites: .NET 10 SDK, Amazon.Lambda.Tools, and authorized AWS access to
account `915136666174`. The historical CLI profile name is `personal`; confirm
it exists and resolves to the intended account before using it. The deployment
in this session used the signed-in browser because no local CLI credentials
were configured. Do not extract browser credentials to configure CLI access.

From the repository root:

```bash
dotnet build backend/Flashcards.sln -c Release
dotnet tool install --global Amazon.Lambda.Tools
cd backend/Flashcards
dotnet lambda package --configuration Release --output-package /tmp/flashcards.zip
```

If the tool is already installed, use the existing installation or update it as
needed. Packaging is local and does not deploy. Before a live update, preserve
the current code ZIP and configuration for rollback and verify the target AWS
identity. Keep the execution role, configuration/secrets, Function URL, memory,
timeout, and architecture unless the task explicitly requires changing them.

When deployment is authorized, from `backend/Flashcards`:

```bash
dotnet lambda deploy-function flashcads-lambda-api --region eu-west-1 --profile personal
```

The checked-in defaults select `dotnet10` and Ireland. An alternative is the
AWS console: Lambda / existing function / Code / Update / Update from a .zip
file. Upload the verified ZIP; verify Runtime settings show .NET 10, handler
`Flashcards`, and x86_64. Code and runtime settings are separate console updates.
Do not create a replacement function, endpoint, IAM policy, or Amplify backend.

Wait for AWS to report successful update, compare the code hash to the uploaded
ZIP, inspect recent CloudWatch logs, and verify these harmless GET endpoints:

- API `/frontpage`: HTTP 200 and a nonempty deck array (six at deployment).
- API `/650195ebd972192679c2d749`: HTTP 200 and a card array (16 at deployment).
- Frontend example deck: renders a definition and NEXT.

The 2026-12-02 .NET 10 deployment passed these checks. Do not submit CRM login
credentials or send report emails without authorization. Never use
`GET /keycrm/token` as a health probe. Rollback requires restoring a matched
code artifact and runtime plus any configuration changed during deployment.
Keep backup files private and outside Git; temporary `/tmp` backups are not
permanent recovery storage.

## Known production follow-ups

- `app.flashcardmate.net` failed DNS resolution; use the Amplify default domain.
- Deep links currently render the SPA with HTTP 404; a proper Amplify SPA 200
  rewrite is a separate follow-up. No redirect rules were changed here.
- Existing dependency security advisories remain in frontend and backend.
- The Lambda console previously warned about public Function URL permissions,
  but live GET checks passed; verify before making any IAM changes.
- For the full incident timeline, console links, package hash, and deployment
  record, consult `docs/operations.md`.

## CRM reporting outage (2026-12-04)

The legacy `/statistics/catalog/products` upstream route now returns 404 even
with valid CRM authentication. The helper turns that failure into HTTP 500 and
its UI misleadingly keeps zero totals visible. The current KeyCRM Products
analytics UI uses `https://analytics.keycrm.app/v1/load`, JSON queries, a
`results[0].data` envelope, dotted field names, and a separate analytics bearer
value. A new public API key is not a drop-in fix. See the contract comparison in
`docs/operations.md` before changing the connector. The connector now gets `analytics_jwt` from `/auth/profile` using the signed-in
CRM token, queries the new endpoint, reads all pages, and maps decimal values
back to the helper report model. Frontend errors are visible rather than shown
as zero sales. Never persist analytics tokens or cache CRM login across users.
See the repair deployment record in the runbook for live validation status.

### Verified CRM repair deployment

Commit `dda0611` was deployed on 2026-12-04: Lambda ZIP updated successfully,
and Amplify deployment **30** finished Deployed. The deployed frontend bundle
was `index-CwK-R3Ks.js`. Browser checks on the actual AWS helper matched KeyCRM
for two nonzero November brand reports (categories 342 and 244), plus valid empty
reports. A separate signed-out browser showed the session error and no totals
table. Re-run those comparisons after future contract changes; never assume an
HTTP 200 alone proves report correctness. Password login and sending report
emails were not exercised during these read-only sales checks; the existing
signed-in CRM session was used. There are no analytics tokens in the repository.

For future local Playwright launches, explicitly enable `chromiumSandbox: true`
so Chromium does not use Playwright's default `--no-sandbox` flag. Keep browser
profiles and rollback configuration private and outside the repository.
