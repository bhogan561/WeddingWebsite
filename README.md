# Maya & Benjamin · Wedding RSVP

Frontend-only RSVP for **Maya Marangoni and Benjamin Hogan**, May 6, 2028. The independent Canva wedding website remains at https://hogan2028.com. The production RSVP URL is https://rsvp.hogan2028.com, hosted through GitHub Pages in `bhogan561/WeddingWebsite`. Deployment is authorized; the project owner has confirmed successful manual live frontend/backend integration testing.

The deployed Google Apps Script endpoint is configured in `public/js/config.js`. The backend is developed and deployed separately; no Apps Script source, clasp configuration, database, proxy or backend deployment workflow belongs in this repository. The frontend deployment workflow is `.github/workflows/deploy.yml`.

## Local development

Use Node.js 22 or newer and npm. There are no runtime dependencies. Playwright is the only direct development dependency.

```sh
npm ci
npm run dev
```

Open **http://127.0.0.1:4173**. On Windows PowerShell with script execution disabled, use `npm.cmd` and `npx.cmd` in place of `npm` and `npx`.

`npm run dev` always uses fictional data, even though the real API endpoint is configured. The development server binds only to loopback. It injects a mock development marker into the HTML response and exposes the fictional browser mock modules under `/__dev/`. The client requires both that marker and an exact loopback hostname to activate mocks. Query parameters, browser storage, and public configuration cannot switch on mock mode. Reloading the page resets all fictional responses and sessions. See [mock invitations and scenarios](docs/MOCKS.md).

### Live API integration testing

```sh
npm run dev:live
```

Open **http://127.0.0.1:4175**. This serves the same frontend with a “Real RSVP backend” banner and sends requests directly to the deployed Apps Script endpoint through the existing transport. There is no proxy. Mock files return 404 and no mock activation marker is present. The different port lets mock and live previews run side by side. To switch modes, open the corresponding URL; stop either server with Ctrl+C. An optional `-- --port=4180` argument changes that command's port without changing its API mode.

| Command | Default URL | API |
| --- | --- | --- |
| `npm run dev` | http://127.0.0.1:4173 | Fictional browser mocks |
| `npm run dev:live` | http://127.0.0.1:4175 | Deployed Apps Script API |
| `npm run preview` after building | http://127.0.0.1:4174 | Deployed Apps Script API, production assets |

Manual live integration of the current frontend and separately deployed backend has passed, including the `contactPhone` contract and RSVP Phone column. Use only backend-approved fictional test invitations for any further manual integration checks; local mock names are not live test invitations. Automated checks continue to intercept the API and must never submit real RSVPs. Keep all real guest details, session tokens and request captures out of this public repository and its test artifacts.

For a non-mutating connectivity check, open the live preview's browser console and run:

```js
const { config } = await import('/js/config.js');
const { createTransport } = await import('/js/api/transport.js');
const request = createTransport({ endpoint: config.apiEndpoint, timeoutMs: config.requestTimeoutMs });
await request('health'); // Expected: { service: 'wedding-rsvp', version: 1 }
```

The endpoint has passed manual anonymous POST, 302 redirect, CORS, localhost browser fetch and JSON parsing checks. The current frontend/backend contract has also passed manual live integration. Repeat production-origin browser checks after the initial Pages deployment and after future contract or endpoint changes. The frontend's `rsvpDeadline` setting stays `null`. The backend's `rsvpOpen` flag and `RSVP_CLOSED` errors decide whether responses are permitted, including any administrative override. A returned deadline is displayed for information and never overrides `rsvpOpen: true` based on the browser clock.

## Tests and production preview

```sh
npm test
npx playwright install chromium
npm run build
npm run test:e2e
```

Or, after installing the browser, run `npm run check` for unit tests, build and browser tests together. Browser tests start and stop their own mock, production and live preview servers on dedicated ports 5173, 5174 and 5175, leaving manual previews undisturbed. These test URLs are centralized in `tests/support/preview-urls.js`. Browser coverage uses Chromium on desktop and an emulated iPhone viewport; physical iOS/Safari validation remains a release requirement.

Automated tests do not contact the deployed API or submit real RSVPs. Browser tests block external network requests and explicitly intercept the configured endpoint with fictional responses when exercising live/production transport. Unit tests use injected request/fetch implementations. These checks cover name-only lookup, ambiguous/unassigned names, privacy omissions, combined response validation, one API request per lookup/re-verification, mode isolation, contract serialization, failed-save recovery and a backend administrative override with a past deadline without contacting the production backend or modifying real guest data.

```sh
npm run build
npm run preview
```

Open **http://127.0.0.1:4174** to inspect the production output. It uses the configured real API and never falls back to fictional data. The live-testing restrictions above also apply to this preview. If the endpoint is removed, the frontend displays “Online RSVPs aren’t available just yet” and disables invitation lookup.

`dist/` is generated from an explicit file allowlist. It contains only the frontend and `.nojekyll`, excludes mocks/tests/docs/tooling, and rejects a development marker in source HTML. The deployment workflow uploads only this directory as the Pages artifact, including `.nojekyll`. Local build and preview commands do not publish anything; pushes to `main` and manual workflow runs do.

## Structure and architecture

```text
.github/workflows/deploy.yml  Test, build and deploy the static Pages artifact
public/
  index.html              Semantic form steps and metadata
  css/styles.css          Responsive theme and design tokens
  assets/sprig.svg         Temporary decorative line artwork
  js/config.js            Public settings and deployed API endpoint
  js/app.js               DOM rendering, focus, navigation, request lifecycle
  js/state.js             In-memory RSVP model and submission payloads
  js/validation.js        Name, attendance and phone validation
  js/api/client.js        Session lifecycle and response shape validation
  js/api/transport.js     Single HTTP transport for the deployed API
  js/api/errors.js        Safe, consistent user-facing error messages
dev/                      Fictional browser mock and fixtures, never built
scripts/                  Local static server and allowlisted static build
tests/unit/               Node built-in tests: validation, state and API
tests/e2e/                Playwright mobile and desktop workflow tests
docs/                     API contract, scenarios and release steps
```

The app uses native ES modules, HTML forms, and CSS; no bundler or UI framework is required. State is kept in memory and discarded on reload or starting another invitation. The API client alone owns the session token. Tokens, names, phone numbers and RSVP answers never enter browser storage or URL parameters. No analytics, external fonts, cookies or service worker are used. Browser history restoration clears the invitation session.

Attendees come exclusively from the verified invitation. No seats can be added. Each attendee needs an explicit accept/decline response unless one was previously saved. An unnamed accepting guest needs a name. Dietary details are optional for accepting guests. Switching to decline hides those fields and omits stale details from the payload; switching back preserves edits in memory. Review/back navigation preserves entries. Entire invitations may decline.

Invitation lookup sends only first and last names to `verifyInvitation`, which now returns session metadata and the complete nested invitation in API version 1. The centralized client validates both before storing the token and returns the invitation directly. Initial lookup and expired-session re-verification each use one API request; `getInvitation` remains available for an explicit refresh. The old two-request lookup took approximately 9.54 seconds; revised live timing still needs measurement.

Previously saved attendance selections prepopulate. For privacy, the backend does not disclose saved phone numbers, dietary restrictions or actual unnamed guest names. Guests editing an RSVP must reenter those details; leaving dietary restrictions blank replaces previous dietary information. Fresh lookup fields stay empty, and the app never tries to recover undisclosed details from storage or another endpoint. A matched invitation may retain only the current page's draft after session expiry. Name-only lookup is not strong identity verification. Name lookup has no autocomplete or searchable guest directory, and internal invitation grouping identifiers are never displayed or requested.

The review page requires one phone number per invitation, including when everyone declines. It uses `type="tel"` and `autocomplete="tel"`. Common US formats such as `6315550123`, `(631) 555-0123`, `631-555-0123`, `631 555 0123` and `+1 631 555 0123` are accepted. An optional country code 1 (with or without +) and dot separators are also supported. Missing/incomplete numbers, letters, invalid lengths, other country codes and extensions are rejected. Valid numbers format as `(XXX) XXX-XXXX` on blur or submission; typing and partial drafts are untouched. Submission sends `contactPhone` as a ten-digit string and uses that normalized value in the retry fingerprint, so formatting-only changes reuse the request ID. Current drafts survive back/review navigation and matched-invitation session recovery. Confirmation is on-screen only after an explicit successful save acknowledgement; no delivery is promised.

The API client and UI block concurrent saves. An unchanged retry retains the same request ID; only an explicit `saved: true` acknowledgement with a valid timestamp and receipt displays confirmation. Backend closure disables submission with neutral assistance messaging that does not assume a deadline passed; deadline and administrative override enforcement stay on the backend. An expired session asks for verification again and restores draft answers only when the reauthorized invitation ID and attendee IDs match.

Rendering uses DOM creation and `textContent` for guest content. Forms provide field labels, required controls, grouped radio options, inline errors, focus management, a skip link, live loading/error messages and reduced-motion support. CSS custom properties centralize the temporary cream/lavender palette, system serif/script typography and spacing. Artwork and licensed fonts can be replaced later without changing the workflow.

Frontend validation improves usability only. The backend must authenticate requests, authorize every attendee, enforce deadlines, validate all content, rate-limit invitation lookup, and save responses safely. The contract and Apps Script/CORS constraints are in [docs/API.md](docs/API.md).

## Public repository rules

Everything tracked here must be suitable for public access. Mock names, tokens and reserved fictional phone numbers used in tests are explicitly fictional. Never add real guest lists, spreadsheet exports, session tokens, credentials, or backend secrets. Ignore rules reduce accidental additions but are not a substitute for reviewing changes before committing.

`robots.txt` disallows crawling and HTML includes `noindex, nofollow, noarchive`. These discourage search indexing; they provide no access control. The actual guest list must stay behind backend authorization.

## Production deployment

[Deploy RSVP to GitHub Pages](.github/workflows/deploy.yml) runs automatically on every push to `main`. It uses Ubuntu and Node.js 22, installs locked dependencies with `npm ci`, installs Chromium and its system dependencies, and runs `npm run check`. Only a successful check can configure Pages and upload `dist/`; a dependent deployment job publishes that artifact to the `github-pages` environment. Deployments do not overlap, and active deployments finish before another starts. The build job has read-only repository/Pages permissions; only the deployment job receives `pages: write` and `id-token: write`. No personal access token or backend secret is required.

For a manual deployment, open the repository's **Actions** tab, select **Deploy RSVP to GitHub Pages**, choose **Run workflow**, and select **main**. Manual runs from other branches are skipped. The workflow must first exist on the default branch. Committing and pushing this workflow to `main` triggers the first automatic run once repository settings are ready.

In [repository Pages settings](https://github.com/bhogan561/WeddingWebsite/settings/pages), select **GitHub Actions** as the publishing source and save **rsvp.hogan2028.com** as the custom domain. The DNS administrator should configure only `CNAME rsvp -> bhogan561.github.io`, then enable **Enforce HTTPS** after GitHub provisions the certificate. A repository `CNAME` file is not required for this custom Actions workflow. The apex domain and Canva website remain independent.

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for setup, troubleshooting and rollback. If checks fail, inspect the failing Actions step; deployment is blocked. If Pages configuration or deployment fails, confirm the publishing source, allowed official actions, permissions and environment rules. DNS/certificate problems require checking the custom domain and the single `rsvp` DNS record. After the first deployment, verify the production URL, mobile layout, security metadata and API transport with an approved fictional test invitation. Deployment success alone does not prove the custom domain is ready.
