# Maya & Benjamin · Wedding RSVP

Frontend-only RSVP for **Maya Marangoni and Benjamin Hogan**, May 6, 2028. The independent Canva wedding website remains at https://hogan2028.com. This frontend is intended for https://rsvp.hogan2028.com on GitHub Pages, but **has not been deployed**.

The existing repository was empty when this initial implementation began. There is no backend, Apps Script source, clasp configuration, database, production connection, or deployment workflow in this repository.

## Local development

Use Node.js 22 or newer and npm. There are no runtime dependencies. Playwright is the only direct development dependency.

```sh
npm ci
npm run dev
```

Open **http://127.0.0.1:4173**. On Windows PowerShell with script execution disabled, use `npm.cmd` and `npx.cmd` in place of `npm` and `npx`.

The development server binds only to loopback. It injects a development marker into the HTML response and exposes the fictional browser mock modules under `/__dev/`. The client requires both that marker and an exact loopback hostname to activate mocks. Query parameters, browser storage, and public configuration cannot switch on mock mode. Reloading the page resets all fictional responses and sessions. See [mock invitations and scenarios](docs/MOCKS.md).

## Tests and production preview

```sh
npm test
npx playwright install chromium
npm run build
npm run test:e2e
```

Or, after installing the browser, run `npm run check` for unit tests, build and browser tests together. Browser tests start and stop their own development and production preview servers on ports 4173 and 4174; stop manual previews on these ports first. Browser coverage uses Chromium on desktop and an emulated iPhone viewport; physical iOS/Safari validation remains a release requirement.

```sh
npm run build
npm run preview
```

Open **http://127.0.0.1:4174** to inspect the production output. With the API endpoint unset, production displays “Online RSVPs aren’t available just yet” and disables invitation lookup. It never falls back to fictional data. This is expected until integration is completed.

`dist/` is generated from an explicit file allowlist. It contains only the frontend and `.nojekyll`, excludes mocks/tests/docs/tooling, and rejects a development marker in source HTML. Use this output for eventual hosting. No command here publishes anything.

## Structure and architecture

```text
public/
  index.html              Semantic form steps and metadata
  css/styles.css          Responsive theme and design tokens
  assets/sprig.svg         Temporary decorative line artwork
  js/config.js            Public settings and future API endpoint
  js/app.js               DOM rendering, focus, navigation, request lifecycle
  js/state.js             In-memory RSVP model and submission payloads
  js/validation.js        Form validation and deadline checks
  js/api/client.js        Session lifecycle and response shape validation
  js/api/transport.js     Single HTTP transport for the future API
  js/api/errors.js        Safe, consistent user-facing error messages
dev/                      Fictional browser mock and fixtures, never built
scripts/                  Local static server and allowlisted static build
tests/unit/               Node built-in tests: validation, state and API
tests/e2e/                Playwright mobile and desktop workflow tests
docs/                     Proposed API contract, scenarios and release steps
```

The app uses native ES modules, HTML forms, and CSS; no bundler or UI framework is required. State is kept in memory and discarded on reload or starting another invitation. The API client alone owns the session token. PINs are cleared on lookup; tokens, names, email and RSVP answers never enter browser storage or URL parameters. No analytics, external fonts, cookies or service worker are used. Browser history restoration clears the invitation session.

Attendees come exclusively from the verified invitation. No seats can be added. Each attendee needs an explicit accept/decline response unless one was previously saved. An unnamed accepting guest needs a name. Dietary details are optional for accepting guests. Switching to decline hides those fields and omits stale details from the payload; switching back preserves edits in memory. Review/back navigation preserves entries. Entire invitations may decline.

The API client and UI block concurrent saves. An unchanged retry retains the same request ID; only an explicit `saved: true` acknowledgement with a valid timestamp and receipt displays confirmation. Backend deadline closure disables submission; known deadline instants are also checked locally at transitions, when the tab becomes visible, and at the deadline. An expired session asks for verification again and restores draft answers only when the reauthorized invitation ID and attendee IDs match.

Rendering uses DOM creation and `textContent` for guest content. Forms provide field labels, required controls, grouped radio options, inline errors, focus management, a skip link, live loading/error messages and reduced-motion support. CSS custom properties centralize the temporary cream/lavender palette, system serif/script typography and spacing. Artwork and licensed fonts can be replaced later without changing the workflow.

Frontend validation improves usability only. The backend must authenticate requests, authorize every attendee, enforce deadlines, validate all content, rate-limit invitation lookup, and save responses safely. The proposed contract and Apps Script/CORS constraints are in [docs/API.md](docs/API.md).

## Public repository rules

Everything tracked here must be suitable for public access. Mock names, PINs, tokens used in tests and `.test` email addresses are explicitly fictional. Never add real guest lists, invitation PINs, spreadsheet exports, session tokens, credentials, or backend secrets. Ignore rules reduce accidental additions but are not a substitute for reviewing changes before committing.

`robots.txt` disallows crawling and HTML includes `noindex, nofollow, noarchive`. These discourage search indexing; they provide no access control. The actual guest list must stay behind backend authorization.

## Before production

Follow [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). The final API, browser CORS/redirect behavior, actual RSVP deadline, approved wedding artwork/fonts, custom domain/DNS and GitHub Pages deployment setup remain outstanding. No deployment, DNS modification, production guest access, or Git commit has been performed by this initial implementation.
