# Short link — civicvoices.azurewebsites.net

A tiny Node.js redirect app on a **free** Azure App Service plan that gives the site a shorter address.
Every request is answered with `302` to the Container App, keeping the path and query string:

`https://civicvoices.azurewebsites.net/signup?code=ABCD` →
`https://ca-civic-voices.happypond-efb65f80.centralus.azurecontainerapps.io/signup?code=ABCD`

| Item | Value |
| --- | --- |
| Web App | `civicvoices` (resource group `rg-civic-voices`, West US 3) |
| Plan | `asp-civic-voices-shorturl`: Linux **F1 (Free)**. Central US had no F1 quota |
| Runtime | `NODE\|24-lts`, startup command `node server.mjs`, HTTPS only, TLS ≥ 1.2, FTPS disabled |
| App setting | `SCM_DO_BUILD_DURING_DEPLOYMENT=false` (no build step; `server.mjs` has no dependencies) |
| Cost | $0. F1 has no Always On, so the first request after an idle period takes about 10 s |

The site shows this address wherever people type one: invite cards, codes on the big screen, certificates, the printed guide.
It comes from the GitHub variable `SHORT_SITE_URL` (build argument `NEXT_PUBLIC_SHORT_SITE_URL`). Links and QR codes hold the
real address, so they work without this app.

Safety: only origin-form request targets (`/path?query`) are redirected. Absolute-form targets get `400`, and a
scheme-relative path (`//host`) stays on the Container App's origin, so it can't become an open redirect.
Responses use `Cache-Control: no-store`, so browsers won't cache the destination if it changes later.

## Test

```powershell
node --test infra/short-link/server.test.mjs
```

## Update (for example, when the Container App URL or a custom domain changes)

Edit `destination` in `server.mjs` and the test, run the test, then deploy only this file:

```powershell
$sub = "efae4e59-e2a1-4f9c-8427-b8bde9dbdf6e"
Compress-Archive -Path infra\short-link\server.mjs -DestinationPath "$env:TEMP\short-link.zip" -Force
az webapp deploy --subscription $sub -g rg-civic-voices -n civicvoices --src-path "$env:TEMP\short-link.zip" --type zip
curl.exe -sI https://civicvoices.azurewebsites.net/login   # expect 302 with Location on the Container App
```

This folder is excluded from the app's Docker image (`.dockerignore` excludes `infra`). CI lints it, but Vitest
does not run `server.test.mjs`. Run the test with the command above.
