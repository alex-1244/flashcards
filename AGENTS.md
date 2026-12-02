# Agent guide

## Purpose and scope

This repository contains two user flows in one React frontend: flashcard decks
and an NGD CRM helper for partners, products, sales totals, and reports. The API
is an ASP.NET application hosted as an AWS Lambda ZIP deployment.

Repository: https://github.com/alex-1244/flashcards (production branch: `main`).
Local checkout: `/home/alext/Projects/flashcards`.

Start with this file before investigating production. Keep it and the operations
runbook current when hosting, routes, or deployment procedures change.
See [docs/operations.md](docs/operations.md) for infrastructure, deployment,
verification, and the December 2026 investigation findings.

## Source map

- `frontend/src/main.tsx`: React Router routes.
- `frontend/src/apiConfig.tsx`: development and production API addresses.
- `frontend/src/Frontpage/`: deck index; `App.tsx`, `Deck/`, `Flashcard/`: deck UI.
- `frontend/src/Ngd/`: CRM login, token storage, partners, product reports.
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
secrets as described in the runbook. No automated test project or frontend test
script is currently present. Verify the specific changed flow; avoid sending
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
- The project and deployment defaults target .NET 10. The last observed live
  Lambda still runs .NET 6; a source push does not deploy the backend.
- `amplify.yml` builds only the frontend with Node 22. The Amplify build image
  must be Amazon Linux 2023; Amazon Linux 2 is too old for Node 22.
- Production may run an older commit than `main`; check the Amplify deployment
  history and Lambda configuration rather than inferring live behavior from HEAD.
- CRM tokens are stored under `TOKEN_CACHE` in browser localStorage with a
  one-day client expiration. Never dump localStorage while diagnosing login.
- Some nominally HTTP read routes retrieve CRM tokens. Use harmless deck/index
  endpoints for unauthenticated health checks, not `/keycrm/token`.
