# Maya & Benjamin · Wedding RSVP

Frontend-only RSVP for **Maya Marangoni and Benjamin Hogan**, May 6, 2028. The independent Canva wedding website remains at https://hogan2028.com. This frontend is intended for https://rsvp.hogan2028.com on GitHub Pages, but **has not been deployed**.

The deployed Google Apps Script endpoint is configured in `public/js/config.js`. The backend is developed and deployed separately; no Apps Script source, clasp configuration, database, proxy or deployment workflow belongs in this repository. The frontend has not been deployed.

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

The backend currently has **RSVP submissions and confirmation emails intentionally disabled**. Use only backend-approved test invitations for manual lookup/integration testing; the fictional mock credentials are not live credentials. Do not attempt live saves or rely on confirmation email delivery while those backend features are disabled. Keep all real guest details, PINs, session tokens and request captures out of this public repository and its test artifacts.

For a non-mutating connectivity check, open the live preview's browser console and run:

```js
const { config } = await import('/js/config.js');
const { createTransport } = await import('/js/api/transport.js');
const request = createTransport({ endpoint: config.apiEndpoint, timeoutMs: config.requestTimeoutMs });
await request('health'); // Expected: { service: 'wedding-rsvp', version: 1 }
```

The endpoint has passed manual anonymous POST, 302 redirect, CORS, localhost browser fetch and JSON parsing checks. That confirms transport availability; authenticated invitation/response shape compatibility still needs approved manual testing. The frontend's `rsvpDeadline` setting stays `null`. The backend's `rsvpOpen` flag and `RSVP_CLOSED` errors decide whether responses are permitted, including any administrative override. A returned deadline is displayed for information and never overrides `rsvpOpen: true` based on the browser clock.

## Tests and production preview

```sh
npm test
npx playwright install chromium
npm run build
npm run test:e2e
```

Or, after installing the browser, run `npm run check` for unit tests, build and browser tests together. Browser tests start and stop their own mock, production and live preview servers on dedicated ports 5173, 5174 and 5175, leaving manual previews undisturbed. These test URLs are centralized in `tests/support/preview-urls.js`. Browser coverage uses Chromium on desktop and an emulated iPhone viewport; physical iOS/Safari validation remains a release requirement.

Automated tests do not contact the deployed API or submit real RSVPs. Browser tests block external network requests and explicitly intercept the configured endpoint with fictional responses when exercising live/production transport. Unit tests use injected request/fetch implementations. These checks cover mode isolation, contract serialization, failed-save recovery and a backend administrative override with a past deadline without modifying guest data or sending email.

```sh
npm run build
npm run preview
```

Open **http://127.0.0.1:4174** to inspect the production output. It uses the configured real API and never falls back to fictional data. The live-testing restrictions above also apply to this preview. If the endpoint is removed, the frontend displays “Online RSVPs aren’t available just yet” and disables invitation lookup.

`dist/` is generated from an explicit file allowlist. It contains only the frontend and `.nojekyll`, excludes mocks/tests/docs/tooling, and rejects a development marker in source HTML. Use this output for eventual hosting. No command here publishes anything.

## Structure and architecture

```text
public/
  index.html              Semantic form steps and metadata
  css/styles.css          Responsive theme and design tokens
  assets/sprig.svg         Temporary decorative line artwork
  js/config.js            Public settings and deployed API endpoint
  js/app.js               DOM rendering, focus, navigation, request lifecycle
  js/state.js             In-memory RSVP model and submission payloads
  js/validation.js        Form validation and deadline checks
  js/api/client.js        Session lifecycle and response shape validation
  js/api/transport.js     Single HTTP transport for the deployed API
  js/api/errors.js        Safe, consistent user-facing error messages
dev/                      Fictional browser mock and fixtures, never built
scripts/                  Local static server and allowlisted static build
tests/unit/               Node built-in tests: validation, state and API
tests/e2e/                Playwright mobile and desktop workflow tests
docs/                     Proposed API contract, scenarios and release steps
```

The app uses native ES modules, HTML forms, and CSS; no bundler or UI framework is required. State is kept in memory and discarded on reload or starting another invitation. The API client alone owns the session token. PINs are cleared on lookup; tokens, names, email and RSVP answers never enter browser storage or URL parameters. No analytics, external fonts, cookies or service worker are used. Browser history restoration clears the invitation session.

Attendees come exclusively from the verified invitation. No seats can be added. Each attendee needs an explicit accept/decline response unless one was previously saved. An unnamed accepting guest needs a name. Dietary details are optional for accepting guests. Switching to decline hides those fields and omits stale details from the payload; switching back preserves edits in memory. Review/back navigation preserves entries. Entire invitations may decline.

The API client and UI block concurrent saves. An unchanged retry retains the same request ID; only an explicit `saved: true` acknowledgement with a valid timestamp and receipt displays confirmation. Backend closure disables submission; deadline and administrative override enforcement stay on the backend. An expired session asks for verification again and restores draft answers only when the reauthorized invitation ID and attendee IDs match.

Rendering uses DOM creation and `textContent` for guest content. Forms provide field labels, required controls, grouped radio options, inline errors, focus management, a skip link, live loading/error messages and reduced-motion support. CSS custom properties centralize the temporary cream/lavender palette, system serif/script typography and spacing. Artwork and licensed fonts can be replaced later without changing the workflow.

Frontend validation improves usability only. The backend must authenticate requests, authorize every attendee, enforce deadlines, validate all content, rate-limit invitation lookup, and save responses safely. The proposed contract and Apps Script/CORS constraints are in [docs/API.md](docs/API.md).

## Public repository rules

Everything tracked here must be suitable for public access. Mock names, PINs, tokens used in tests and `.test` email addresses are explicitly fictional. Never add real guest lists, invitation PINs, spreadsheet exports, session tokens, credentials, or backend secrets. Ignore rules reduce accidental additions but are not a substitute for reviewing changes before committing.

`robots.txt` disallows crawling and HTML includes `noindex, nofollow, noarchive`. These discourage search indexing; they provide no access control. The actual guest list must stay behind backend authorization.

## Before production

Follow [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). Confirm authenticated response compatibility and backend readiness, repeat browser checks from the eventual RSVP origin, supply approved wedding artwork/fonts, and configure the custom domain/DNS and GitHub Pages when ready. Backend submissions and emails must be enabled separately before opening RSVPs to guests. No website deployment or DNS modification has been performed.
