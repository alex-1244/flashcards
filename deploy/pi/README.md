# CRM helper on the Raspberry Pi

This deployment keeps the current application and CRM contract. The Pi frontend
opens `/ngd/login` from `/`; it calls the Pi backend through same-origin `/api`.
The existing AWS build keeps its original API default. Flashcard code has not
been removed, but no JsonBin credentials are installed for this deployment.

## Build and deploy

Build on the ARM64 Pi from the repository root, using a new immutable release tag:

```bash
docker build -f deploy/pi/backend.Dockerfile -t localhost:5000/crm-helper-backend:RELEASE .
docker build -f deploy/pi/frontend.Dockerfile -t localhost:5000/crm-helper-frontend:RELEASE .
docker push localhost:5000/crm-helper-backend:RELEASE
docker push localhost:5000/crm-helper-frontend:RELEASE
```

The Docker build context excludes development configuration, environment files,
and build artifacts. Use .NET 10 and Node 22; the images support ARM64 natively.

Prepare `/opt/attools/crm-helper/secrets/appsettings.Production.json` outside Git.
Initially this is `{}`; login uses credentials supplied by each CRM user, not a
shared server account. Optional SMTP configuration uses `Email:Username` and
`Email:Password` in that private JSON file. The file must be readable by the
backend's non-root UID/GID 1654. Email delivery is not configured initially.

Create external Docker network `attools-tunnel` and connect the existing
`cloudflared` container to it while preserving its other networks. In Portainer,
create standalone stack `crm-helper` from `compose.yml`, setting `IMAGE_TAG` to
the built release tag. Do not publish either container's ports on the Pi.

Before adding public ingress, confirm the existing Cloudflare Access wildcard
application protects `crm.attools.pp.ua` with the family policy. Add a proxied
CNAME to the existing `rp1-tools` tunnel. Add this ingress entry before its final
404 rule, preserving all existing entries:

```yaml
- hostname: crm.attools.pp.ua
  service: http://crm-helper-frontend:80
```

Validate ingress and restart only the connector. This briefly affects other
tunnel routes; verify the cars route afterward. Infrastructure inventory and
Access policy operations belong in the private `attools-infra` repository.

## Verification

- Run `dotnet test backend/Flashcards.sln -c Release`.
- Frontend Docker build runs `npm ci` and `npm run build` with Node 22.
- Inside the frontend container, `/healthz` and `/api/healthz` must return 200.
- `/` must redirect to the relative URL `/ngd/login`; SPA deep links return 200.
- `/api/keycrm/partners` without a CRM token must return 401, not retrieve a
  shared server token. Never use `/keycrm/token` as a health probe.
- Anonymous public requests to both UI and API must redirect to Cloudflare
  Access. An authorized browser should render the CRM login page.
- CRM login, report totals, downloads, and email are separate functional checks;
  do not claim those passed based on health endpoints alone. Do not send emails
  as a smoke test.

## Rollback (record before deployment)

This is an additional deployment; existing Lambda and Amplify hosting are not
changed. For an initial-deployment failure, remove only the CRM ingress/CNAME,
then stop/remove the `crm-helper` stack through Portainer. Preserve the private
configuration file and built images. Restore the previous connector config from
its private backup, validate it, restart the connector, and check the cars route.
Do not remove Access wildcard protection or unrelated networks/services.

For later application updates, record both current image digests and the stack
file before changing `IMAGE_TAG`; rollback to the prior tag through Portainer.
Rebuilding or pushing source to GitHub does not update this Pi stack.
