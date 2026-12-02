# Flashcards API

ASP.NET Core on .NET 10, deployed as a ZIP to AWS Lambda
`flashcads-lambda-api` in `eu-west-1`.

See [the operations runbook](../docs/operations.md) for local configuration,
packaging, deployment, production URLs, and troubleshooting. The live
function was upgraded to .NET 10 on 2026-12-02. Future source changes still
require a separate backend deployment.

From the repository root:

```bash
dotnet build backend/Flashcards.sln -c Release
dotnet run --project backend/Flashcards --launch-profile Flashcards
```

Requires a .NET 10 SDK and local configuration/secrets. Production deployment is
separate from the Amplify frontend pipeline. Historical Docker/ECR instructions
have been replaced because the observed Lambda uses ZIP packaging.
