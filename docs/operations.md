# Hosting and operations

## Verified Amplify frontend publication — 2026-12-21

The owner authorized committing/pushing the Pi hosting and Ukrainian CRM UI
changes and explicitly allowed the existing Amplify frontend to update too.
Source commit `dca50da` was pushed to `main`; the public Amplify site then
changed from `index-CwK-R3Ks.js` to `index-C_QAnIDy.js` (CSS
`index-D5RWBsoA.css`). The production build keeps the existing Lambda URL;
only Pi image builds set `VITE_API_BASE_URL=/api`. No Lambda code deployment
was performed. AWS console access was signed out, so the current build-setting
flag, console job ID and control-plane job status were not inspected; successful
frontend publication was verified on the public site after the source push.

Validation: Node 22 TypeScript/Vite production build passed. Existing Lambda
`/frontpage` returned HTTP 200 with six decks; the known deck API returned HTTP
200 with 16 cards. A fresh sandboxed Chromium browser rendered the six-link deck
index, loaded the deep-linked deck and exercised NEXT, then rendered the new
Ukrainian CRM login with its labeled inputs and light theme. No JavaScript page
errors occurred. No CRM login credentials or report emails were submitted in
these AWS smoke tests.

The existing Amplify SPA fallback still returns HTTP 404 for deck and CRM deep
links while rendering the correct application. Root returns 200. This predates
the UI deployment and remains a separate rewrite follow-up documented below.

## Additional Pi deployment — 2026-12-12

### Compact CRM layout — 2026-12-12

Frontend `20261212-ui2` reduces the header, page/filter/card padding and brand
card height. The brand list now has only a small “Бренди” title; the eyebrow
and explanatory paragraph were removed. Desktop first-card position moved from
approximately 627px to 439px in the same 1440px viewport. Desktop/mobile visual
checks and the Node 22 ARM64 production build passed. Search/date behavior is
unchanged. Backend remains `20261212-3`. Only frontend was reconciled in the
existing stack. Rollback frontend to `20261212-ui1`; private pre-change stack
file: `/opt/attools/backups/crm-ui-20261212/docker-compose.before-compact.yml`.

### CRM interface update — 2026-12-12

Frontend release `localhost:5000/crm-helper-frontend:20261212-ui1` replaces
`20261212-2`; backend remains `20261212-3`. Build digest:
`sha256:a51435bc6721a031ad4a34b927f622224f2094499c231bc5a53380a1aab68713`.
The new light layout is scoped to CRM routes. Login now has Ukrainian labels,
a KeyCRM credentials hint, and Enter-to-submit support. Brand cards use an
adaptive grid with case-insensitive name search and empty/loading/error states.
Dates/search persist across report navigation. Both brand and report screens
use Kyiv-time defaults: days 1–5 show the full previous month; from day 6 onward,
the current month through today. Analytics already uses inclusive date ranges,
so the selected end date is sent as-is, not incremented to tomorrow.

Validated: Node 22 ARM64 production image build; eight date-boundary cases
(1st/5th/6th, month/year transitions, leap February, Kyiv midnight); isolated
Chromium desktop/mobile interactions using synthetic data, including search,
presets, report query dates, filter preservation and invalid-date prevention.
Native Pi checks confirm the new bundle, API health and signed-out CRM 401;
anonymous public requests still redirect to Cloudflare Access. No live report
email was sent.

Deployment changed only the frontend image in the existing Portainer stack's
Compose file and reconciled only `frontend` over SSH using project `crm-helper`.
Portainer database, backend, DNS and Access policies were not changed. The
pre-change Compose file is privately saved on the Pi at
`/opt/attools/backups/crm-ui-20261212/docker-compose.before.yml`. Rollback: restore
frontend tag `20261212-2` in the stack and redeploy only frontend; preserve the
current backend and any subsequent configuration changes. Build source snapshot:
`/home/alext/attools-builds/crm-helper-ui-20261212`.

The existing app is also deployed as Portainer standalone stack `crm-helper`
(environment `local`, endpoint 3, stack 5) on ARM64 Pi `rp1-1`, Tailscale
`100.86.183.86`. AWS hosting was not changed or redeployed. See
[`deploy/pi/README.md`](../deploy/pi/README.md) for reproducible configuration,
updates, verification and rollback.

- Hostname: `https://crm.attools.pp.ua`; root redirects to `/ngd/login`.
- Images: `localhost:5000/crm-helper-frontend:20261212-2` and
  `localhost:5000/crm-helper-backend:20261212-3`, built on the Pi with Node 22
  and .NET 10. Portainer stores the deployed Compose file at
  `/data/compose/5/docker-compose.yml` inside its data volume; initial image
  tags are resolved literals from the repository's parameterized template.
- Frontend nginx serves the SPA and proxies `/api/` to backend port 8080.
  Backend config runs Production, as non-root UID/GID 1654.
- Both containers restart unless stopped and publish no host ports. Backend
  uses the stack network; frontend also joins external `attools-tunnel` with
  alias `crm-helper-frontend`. The existing connector was attached to that
  network without disconnecting `car-tracker_default`.
- Existing `rp1-tools` tunnel now includes CRM ingress to
  `http://crm-helper-frontend:80`. A proxied CRM CNAME was added. Existing family
  Access wildcard coverage was verified before routing, including anonymous API
  redirects to the Access team domain. No Access policy was changed.
- Private `/opt/attools/crm-helper/secrets/appsettings.Production.json` is
  initially `{}`. Each user supplies their own CRM login. SMTP is intentionally
  pending by user choice; report email delivery is not ready. JsonBin secrets
  were not installed because this deployment is for the CRM helper.
- Pre-change connector config is saved privately at
  `/opt/attools/backups/crm-helper-20261212/cloudflared-before.yml` on the Pi.
  Source snapshot used for the build is under
  `/home/alext/attools-builds/crm-helper-20261212`.
- Verified: both native ARM64 image builds; Node production build; all four
  .NET regression tests; frontend health; backend health through nginx; SPA
  deep links; relative login redirect; missing CRM session returns 401; frontend
  healthy; connector reconnected. Existing dependency advisory warnings remain.
  Authorized browser loaded the CRM login through existing Google SSO and
  returned backend health JSON through the public hostname. The owner then
  successfully logged into the CRM helper; its partner list rendered. Live
  sales totals, downloads and SMTP have not been verified in this deployment.
  Earlier failed login attempts returned upstream HTTP 400; temporary response
  classification diagnostics were removed. Final logging records only status
  and exception types, never credentials or response bodies.

Infrastructure inventory lives in the separate private `attools-infra`
repository. Do not push this app's `main` merely to record the Pi deployment:
Amplify auto-build behavior still applies. Local source changes are not an AWS
deployment.

Observed on **2026-12-02** through the signed-in AWS console, source inspection,
and browser checks. Status observations are historical; recheck before acting.
No deployments, IAM changes, or DNS changes were made during this investigation.

## Infrastructure inventory

| Component | Configuration |
| --- | --- |
| AWS account | `915136666174` (personal account) |
| Main region | `eu-west-1`, Europe (Ireland) |
| Frontend | AWS Amplify Hosting, app `flashcards`, ID `d3fyugfo19ojnj`, branch `main` |
| Git source | `alex-1244/flashcards`, `main` |
| Live frontend | `https://main.d3fyugfo19ojnj.amplifyapp.com` |
| Configured custom domain | `https://app.flashcardmate.net` |
| API | Lambda `flashcads-lambda-api` (spelling is intentional) |
| API deployment | ZIP; .NET 10 after 2026-12-02 upgrade, 256 MB memory, 30-second timeout, 512 MB temporary storage |
| API endpoint | `https://hp7nr7ovbmqe42ognx7wbnjncu0hzkba.lambda-url.eu-west-1.on.aws` |
| API integration | `AddAWSLambdaHosting(LambdaEventSource.HttpApi)`; frontend calls the Function URL directly |
| Flashcard data | JsonBin, via backend `JsonBinConnector` |
| CRM | `KeyCrmConnector`; browser supplies credentials to backend login endpoint |
| Report delivery | Gmail SMTP (`smtp.gmail.com:587`, TLS), via `ReportEmailService` |

Console entry points:

- [Amplify app](https://eu-west-1.console.aws.amazon.com/amplify/apps/d3fyugfo19ojnj/overview?region=eu-west-1)
- [Amplify deployments](https://eu-west-1.console.aws.amazon.com/amplify/apps/d3fyugfo19ojnj/branches/main/deployments?region=eu-west-1)
- [Lambda](https://eu-west-1.console.aws.amazon.com/lambda/home?region=eu-west-1#/functions/flashcads-lambda-api)
- [Payments](https://us-east-1.console.aws.amazon.com/costmanagement/home?region=us-east-1#/paymentsoverview/payments-due)

Other resources found (do not confuse with the flashcards frontend):

- Amplify app `ngd-saler`, ID `d305re8ud7cjvi`, branch `main`:
  `https://main.d305re8ud7cjvi.amplifyapp.com`. This is a separate counter-style
  sales helper, not the CRM login route in this repository.
- S3 deployment bucket
  `amplify-amplify0643f8d788084-staging-153317-deployment`, Ireland, created
  2023-03-24. Its `amplify-meta.json` identifies **ngd-saler**, not flashcards.
- Four Ireland Lambda functions named
  `amplify-login-{create-auth-challenge,define-auth-challenge,verify-auth-challenge,custom-message}-c80244a4`.
  Their observed runtime was Node.js 16. Their relationship to the current CRM
  flow was not established; the React login code calls the API directly.
- CloudFront's distribution list and Route 53's hosted-zone list showed no
  entries. This does not establish the custom domain's external DNS provider or
  the absence of Amplify-managed delivery infrastructure.

## Frontend routes

All paths below are relative to `https://main.d3fyugfo19ojnj.amplifyapp.com`.
The source of truth is `frontend/src/main.tsx`.

| Path | Purpose |
| --- | --- |
| `/` | Flashcard deck list (it is not an intentionally empty page) |
| `/:binId` | Individual flashcard deck |
| `/ngd/login` | CRM username/password form |
| `/ngd/partners` | CRM partner list |
| `/ngd/partners/:id` | Partner products, sales totals, date selection, reports |

Known example: `/650195ebd972192679c2d749/` is “words for vision”. It displayed
“notice”, its definition, and NEXT during verification. The login page loaded;
no CRM credentials were entered and no authenticated CRM flow was tested.

Login posts to `/keycrm/token`, caches the returned token, and navigates to
`/ngd/partners`. An existing cached token skips the login form. Subsequent CRM
requests use the custom `Authentication` header. Report dates use `dd-MM-yyyy`.
`POST /keycrm/report` sends an email; do not invoke it casually.

## Local configuration

Use .NET user secrets or environment variables for private configuration. The
project already has a `UserSecretsId`; do not reinitialize it unnecessarily.
From the repo root, for example:

```bash
dotnet user-secrets set 'JsonBin:ApiKey' '<secret>' --project backend/Flashcards
```

Configuration keys used by the code:

- `JsonBin:ApiKey`, `JsonBin:BaseUrl`, `JsonBin:FlashcardsCollectionId`.
- `KeyCrm:BaseUrl`, `KeyCrm:Username`, `KeyCrm:Password`.
- `Email:Username`, `Email:Password`.

Environment-variable equivalents use `__`, such as `JsonBin__ApiKey`.
Do not paste real values into chat or commit them. User secrets are local only;
they are not automatically deployed to Lambda. Preserve production configuration
through the existing approved secret/configuration mechanism; the live secret
storage mechanism was not inspected.

## Frontend deployment

1. Use Node 22 (`frontend/.nvmrc`), then run `npm ci` and `npm run build`
   in `frontend/`. The output is `frontend/dist/`.
2. The root `amplify.yml` is the versioned build specification. It overrides the
   old console spec, selects Node 22 with nvm, installs from the lockfile, and
   publishes `frontend/dist/`. It builds only the frontend, not the Lambda API.
3. Amplify Hosting / Build settings must use **Amazon Linux 2023**. This setting
   was changed from Amazon Linux 2 during the repair on 2026-12-02. Instance type
   and timeout were preserved. A deployment is needed for the image to take effect.
4. Once deployment is authorized, push/merge to the connected `main` branch if
   automatic builds are enabled (confirmed Enabled on 2026-12-02), or use the
   existing branch redeploy action.
   Monitor both build and deploy phases.
5. Verify `/`, a deck deep link, and `/ngd/login` directly after deployment.
   Deep links require SPA fallback routing to `index.html`; preserve existing
   Amplify rewrites. Check the browser network panel for API failures.

Do not redeploy merely to fix a DNS or billing problem. Confirm a successful
deployment before claiming that changes on `main` are live.

## Backend deployment (.NET 10)

The project now targets `net10.0`; root `global.json` selects a .NET 10 SDK.
Docker SDK/runtime images use 10.0, and the Lambda defaults specify `dotnet10`,
`eu-west-1`, `flashcads-lambda-api`, handler `Flashcards`, 256 MB, and 30 seconds.
The Lambda hosting package is 2.2.1. An unnecessary explicit caching package was
removed; the shared ASP.NET runtime supplies it.

AWS supports the [managed .NET 10 runtime](https://aws.amazon.com/blogs/compute/net-10-runtime-now-available-in-aws-lambda/).
The deployed API is a **ZIP**, not a container. Historical ECR commands in the
old README were not the observed deployment path. The live Lambda was upgraded to .NET 10 on 2026-12-02 (see deployment record
below). Compiling/pushing future changes does not deploy the backend.

Build and package without deploying:

```bash
dotnet build backend/Flashcards.sln -c Release
dotnet tool install --global Amazon.Lambda.Tools
cd backend/Flashcards
dotnet lambda package --configuration Release --output-package /tmp/flashcards.zip
```

If the tool is already installed, inspect/update it as needed. Packaging was
verified using SDK 10.0.404 and Amazon.Lambda.Tools 7.0.0. The resulting archive
contains a framework-dependent net10.0 build for linux-x64.

When backend deployment is authorized, first verify the AWS identity, save a
rollback artifact/configuration, and preserve the existing role and secrets.
Then, from `backend/Flashcards`:

```bash
dotnet lambda deploy-function flashcads-lambda-api --region eu-west-1 --profile personal
```

The defaults now align with .NET 10, but this changes the live runtime and code.
Do not enable a new Function URL or broaden IAM permissions incidentally.
Rollback must restore both the previous artifact and its matching runtime.

After deployment, inspect Lambda update status and CloudWatch logs, then check
`GET /frontpage`, a known deck GET, and the browser routes. Validate CRM login
only with user-provided authorization and credentials. Do not log tokens or
send email reports as an automatic deployment check.

## Incident findings and next-time checklist

### Billing suspension (2026-12-02)

The owner found the account suspended for two missed payments and paid them.
Both $1.10 payments showed Completed, both invoices Paid, and the outstanding
balance was $0.00. A suspension banner remained during the investigation.
No reactivation button was present on Payments. Some Amplify regional listings
reported “Your account is inactive or suspended” and showed an onboarding page
instead of apps. Do not interpret this as proof that resources were deleted.
Later the Ireland app list became visible; full account reactivation was not
separately confirmed.

[AWS reactivation guidance](https://repost.aws/knowledge-center/reactivate-suspended-account)
says credit-card payments normally reactivate services automatically within
minutes, potentially up to 24 hours. If still suspended after that, contact AWS
Support. Check the billing-contact email for additional requirements. Avoid
paying again when the balance is already zero.

### Custom domain and deployment status

- `app.flashcardmate.net` failed with `ERR_NAME_NOT_RESOLVED`.
- The Amplify default domain returned HTTP 200, title “AT Flashcards”; the deck
  list, example deck, and CRM login form rendered.
- Amplify deployment **28**, started 2025-05-03, failed in the build phase and
  its deploy phase was cancelled. Its commit message matches current HEAD,
  `e0f4a08` (“updated packages\\dotnet to latest version”).
- Deployment **27**, 2024-04-29, was marked Deployed. Deployment 28 logs
  were subsequently inspected; see the repair findings below.
- Do not assume the old custom domain works just because it is displayed in
  Amplify. Diagnose DNS separately and use the default hostname for access.

### Lambda URL permissions warning

The Lambda console showed auth type NONE and warned that permissions required
for public access (`lambda:InvokeFunction` and `lambda:InvokeFunctionUrl`) were
missing. Function URL CORS was disabled, while `Program.cs` configures CORS in
the application. Flashcard data nevertheless loaded in the browser. Treat this
as a warning requiring verification, not proof of the current outage or a reason
to automatically grant access to everyone.

### Investigation order

1. Check Payments, suspension notices, and the billing-contact email.
2. Use Ireland (`eu-west-1`); open the known Amplify app directly by ID if its
   app listing fails. Do not start by searching unrelated regions again.
3. Try the default frontend hostname and the exact desired deep route.
4. If only the custom hostname fails, check DNS/domain registration and Amplify
   domain status. Its DNS provider and registration status are still unknown.
5. Inspect Amplify deployment logs and compare live deployment with Git HEAD.
6. For API failures, inspect browser requests, Lambda status, resource policy,
   and CloudWatch logs before changing runtime, CORS, or IAM.
7. For CRM-only failures, inspect token expiry and upstream connectivity without
   revealing passwords/tokens. Distinguish SMTP report errors from CRM reads.

## Browser access used during this session

The investigation ran from Codex CLI on Omarchy Linux with Playwright and a
visible, separate Chromium profile. The owner entered AWS credentials and MFA
directly in that window. No browser MCP configuration was installed.
Temporary tooling/profile lived under `/tmp/aws-browser-investigation`; it is
not durable project infrastructure and must not be committed or copied into
the repo. Start a new authorized browser session if it is gone. The machine's
initial restricted session could not launch the desktop browser; browser access
worked after session permissions changed. Do not assume the same tool/permission
setup is available in every future session.

## Frontend build repair (2026-12-02)

Deployment 28 logs confirmed Node **16.19.0**, npm 8.19.3, engine warnings for
Vite 6.3.4 / Rollup 4 / esbuild 0.25, then:
`TypeError: crypto$2.getRandomValues is not a function` in Vite's `resolveConfig`.
This was a Node/build-image mismatch, not a TypeScript error or a .NET failure.

The saved console spec ran `cd frontend`, `npm ci`, `npm run build`, published
`frontend/dist`, and cached `frontend/node_modules`. The build image was Amazon
Linux 2. The repair versions the spec in `amplify.yml`, selects Node 22, caches
npm downloads instead of installed dependencies, and changes the console build
image to Amazon Linux 2023. `frontend/package.json` also declares Node 22.

Local validation: frontend production build passed under Node 22.23.5; backend
Release build and Lambda packaging passed under .NET SDK 10.0.404. Existing
nullable/unreachable-code and dependency advisory warnings remain; neither CRM
credentials nor report delivery were exercised. Deployment results are recorded below.

### Verified deployment result

- Commit `9bf5dc6` was pushed to `main`; auto-build was confirmed Enabled in
  App settings / Branch settings.
- Amplify deployment **29** finished **Deployed** on 2026-12-02 (2 minutes
  45 seconds overall; build 1 minute 32 seconds). Cloud build logs confirmed
  Node 22.23.5 and npm 10.9.9. The original Vite error is resolved.
- Cache-busted browser checks confirmed the new `index-DoKMxq1R.js` bundle,
  HTTP 200 at `/`, the six deck links, a working example flashcard with NEXT,
  and the CRM login form. No CRM login was submitted.
- Existing deep-link fallback serves the rendered app with HTTP **404** on
  `/ngd/login/` and the example deck path. This is separate from the repaired
  build. Inspect Amplify Rewrites and redirects and replace the relevant
  error fallback with an appropriate SPA **200 rewrite** in a follow-up;
  preserve real static assets and any other redirects. No redirect rules were
  changed in this repair.
- Custom-domain DNS and Lambda URL permissions were not changed. The live
  Lambda runtime was not upgraded; .NET 10 source/build/package are ready for
  a separate authorized backend deployment.
- Backend startup and `/swagger/v1/swagger.json` were verified locally under
  .NET 10 without calling upstream data/CRM endpoints.
- Dependency advisories remain (frontend audit: 15, including one critical;
  backend restore also reports existing advisories). Plan dependency updates
  separately and revalidate CRM/report behavior.

Documentation-only follow-up commits may use `[skip-cd]` to avoid an unnecessary
Amplify deployment; do not use it for changes that must ship to the frontend.

## Backend deployment record (2026-12-02)

The owner explicitly authorized deploying the backend after the frontend repair.
The existing `flashcads-lambda-api` in Ireland was updated through the signed-in
AWS console because no local AWS CLI/profile credentials were configured.

- Saved the previous code ZIP and SAM configuration under the private temporary
  browser work directory for rollback; do not commit them (configuration may
  contain secrets). These temporary files are not a durable backup.
- Uploaded the locally verified `/tmp/flashcards-net10.zip`, built from the
  .NET 10 source change in `9bf5dc6`.
- Set the managed runtime to **.NET 10 (dotnet10)**; AWS reported successful
  function update. Kept handler `Flashcards`, x86_64 architecture, the existing
  role, environment/configuration, and Function URL. No IAM or CORS changes.
- Uploaded code SHA256 (hex):
  `cad8f7e633defbe23997aaf7c3d2546133c3d706cb7755c8c95106551f50393f`.
  The console's base64 code hash matched the uploaded package.
- `GET /frontpage`: HTTP 200, JSON array with six decks.
- `GET /650195ebd972192679c2d749`: HTTP 200, JSON array with 16 cards.
- A cache-busted frontend deck page rendered a definition and NEXT against the
  upgraded API. CRM credentials and email report delivery were not exercised.

For console deployments, use Code / Update / Update from a .zip file and
Code / Runtime settings / Edit. Verify the selected runtime and saved runtime
in the console rather than assuming a dropdown click changed it. Code and runtime
are separate updates; complete both promptly, then check function status and the
read-only health endpoints above. Preserve a rollback artifact and configuration
before starting. For repeatable future deployment, configure authorized local
AWS access and use the Lambda Tools command documented above.

CloudWatch verification: the new stream
`2026/12/02/[$LATEST]d569616125794ac3975d7258403b5acf` recorded
`INIT_START Runtime Version: dotnet:10.mainline.v117`, followed by three completed
REPORT entries for the verification requests. No ERROR, exception, timeout, or
runtime-exit marker was found in the inspected stream. Observed memory use was
128–130 MB out of 256 MB. First-request duration was about 4.7 seconds; subsequent
requests were about 621 ms and 257 ms.

## CRM statistics contract investigation (2026-12-04)

Read-only inspection of the signed-in KeyCRM product analytics page confirmed
that the helper's upstream contract is obsolete. No CRM records, credentials,
Lambda settings, or application code were changed in this investigation.

The helper requests `/keycrm/products` for a selected category/date range. Its
Lambda calls `https://yiyistore.api.keycrm.app/statistics/catalog/products`
with `filters[category_id][0]`, `filters[created_at][0/1]`, `filters[order]=all`,
`per_page=100`, and `page=1`. An authenticated direct GET to that legacy upstream
route returned HTTP 404 with message "The route statistics/catalog/products
could not be found." Both October and November probes returned the same error.
The helper's November request returned HTTP 500; the frontend left the initial
zero totals visible because it has no loading/error state for failed requests.
Do not interpret those zeros as a valid zero-sales report.

The current CRM interface uses **GET https://analytics.keycrm.app/v1/load**.
Its query string contains `query=<JSON>` and `queryType=multi`. Observed query
contract for the Products view:

- `dimensions`: `orders.products_product_id`, `orders.products_product_name`,
  `orders.products_product_image`.
- `measures`: `orders.products_quantity`, `orders.products_price_sold_avg`,
  `orders.products_purchase`, `orders.products_price_sold`,
  `orders.products_margin_sold`.
- Filters: product ID > 0, quantity > 0, plus brand/category as
  `{member: "orders.products_category_id", operator: "equals", values: ["<category-id>"]}`.
- Date grouping: `timeDimensions` with dimension `orders.ordered_at` and
  `dateRange: ["YYYY-MM-DD", "YYYY-MM-DD"]`; timezone `Europe/Kiev`.
- Sorting: `order: {"orders.products_quantity": "desc"}`.
- Pagination: `limit=100`, `offset=0`, `total=true`; subsequent pages must be read.
- Response envelope: `{pivotQuery, queryType, results}`; product rows are in
  `results[0].data` and row count in `results[0].total`.
- Row keys are dotted measure/dimension names, and observed numeric measures
  were JSON strings. Do not deserialize this as the old plain `List<Product>`.

Mapping to the helper's existing product model:

| Existing field | New analytics field |
| --- | --- |
| `id` | `orders.products_product_id` |
| `title` | `orders.products_product_name` |
| `sales_count` / `salesCount` | `orders.products_quantity` |
| `avg_price` | `orders.products_price_sold_avg` |
| `total_purchase` | `orders.products_purchase` |
| `total_price` | `orders.products_price_sold` |
| `total_margin_amount` | `orders.products_margin_sold` |

The CRM UI confirmed nonzero November sales for the same category used in the
helper probe. Business data and full responses are intentionally not committed.
Main CRM requests and analytics requests both used Bearer authentication, but
with **different bearer values**. The analytics-token acquisition/refresh flow
was not established; do not simply forward the existing CRM token, insert a
public API key, or hardcode a token copied from the browser. Existing application
login uses username/password, not a configured KeyCRM public API key.

A repair needs a verified analytics authentication flow, the new query/envelope
adapter, complete pagination, invariant numeric parsing, explicit date/timezone
semantics, and frontend loading/error states. Compare a repaired report with
CRM for the same dates, category, sources, and grouping before deployment.
This investigation did not establish the exact date KeyCRM retired the route;
the reported November cutoff should not be treated as a verified migration date.

## CRM analytics repair (2026-12-04)

Authentication was verified: `GET /auth/profile` with the main CRM bearer
returns `analytics_jwt`. A fresh value was successfully used for analytics
requests. The connector now obtains this value for each report, rather than
persisting a copied browser credential. It uses the verified ordered-at date
range/category/timezone contract, fetches all `limit`/`offset` pages, parses
numeric strings with invariant decimal handling, and keeps the existing helper
response shape. The login-wide token cache was removed, and partner caches are
isolated per hashed CRM token. CRM partner responses no longer use shared HTTP
response caching.

The frontend now distinguishes loading, valid empty results, and request errors.
It hides report totals/actions on failure, clears expired sessions on 401, and
provides sign-in/retry links. Changing dates cancels stale requests. API errors
are sanitized (401 expired/missing session, 403 denied, 400 invalid date range,
502 upstream/contract failure); upstream exception bodies/tokens are not returned.

Regression suite: `dotnet test backend/Flashcards.sln -c Release`. Tests cover
profile-to-analytics authentication, pagination beyond 100 products, category and
date query semantics, invariant numeric strings/fractional quantity, pending vs
empty/malformed analytics results, and partner-cache isolation. Local checks
matched the CRM November report for a real category, and a simulated upstream
failure displayed an error with no zero-total table. No CRM records or email
reports were modified/sent. Live deployment/verification follows below.

### Verified CRM repair deployment result

- Source commit `dda0611` pushed to `main` on 2026-12-04.
- Amplify deployment **30**: **Deployed**, overall 1 minute 47 seconds, build
  1 minute 33 seconds, deploy 13 seconds. Browser loaded the new
  `/assets/index-CwK-R3Ks.js` bundle.
- Lambda code update succeeded on the existing .NET 10 function, preserving
  runtime/handler/architecture, role, environment, and Function URL.
- Uploaded ZIP SHA256:
  `a36516fb7d9626ea5bdde3e542734b5d81c8009a7ac1bd979b9004c536893451`.
  This matches the code hash shown by AWS. Rollback code/configuration were
  saved privately under the temporary browser work directory before uploading.
- Live helper browser reports for categories 342 (044GARDEN) and 244 (ROAR),
  2026-11-01 through 2026-11-30, matched CRM analytics for quantity, purchase
  cost, sales, and profit. Nonzero monetary data is intentionally not committed.
- Two additional categories with zero results matched valid empty CRM responses.
- Isolated signed-out browser: live API returned 401; deployed UI showed the
  CRM session-expired alert and rendered **no** zero-total table.
- Local browser simulation of upstream 502 similarly showed an error and no
  report table. Four backend regression tests passed and the Node 22 production
  build passed. No email reports were sent.
- CloudWatch stream
  `2026/12/04/[$LATEST]f30f50de7ffc4c3a9d8ea3021acfad76` showed the .NET 10
  runtime and completed verification invocations; no ERROR, timeout, or runtime
  exit marker was present in the inspected stream.
- Live verification used the owner's existing authenticated CRM session. It
  did not enter credentials into the password login form or validate SMTP.

The reporting outage is repaired. Custom-domain DNS and deep-link HTTP 404
fallback are pre-existing independent follow-ups; the helper renders correctly
at the Amplify default domain. Future changes still need separate Lambda and
Amplify deployment/verification, as documented above.
