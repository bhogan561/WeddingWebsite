# GitHub Pages preparation · not deployed

There is no deployment workflow or active deployment configuration in this repository. These are future release steps, not authorization to publish now. The Canva site stays independent at https://hogan2028.com.

## Release prerequisites

1. Confirm the separately deployed Apps Script backend matches [the frontend API contract](API.md), including authentication, deadline/administrative override enforcement, membership authorization, idempotency, concurrency and email confirmation behavior. Backend RSVP submissions and confirmation emails are currently intentionally disabled; enable them separately only when ready for release.
2. Keep the deployed public `apiEndpoint` in `public/js/config.js` and leave the frontend `rsvpDeadline` set to `null`. The backend's `rsvpOpen` and save-time errors are authoritative, including administrative overrides; returned deadline dates are informational. Keep credentials, PINs, real attendee records and spreadsheet data outside the repository. The API URL is public configuration.
3. Verify anonymous browser requests and readable JSON responses across Apps Script redirects from the intended RSVP origin, including Chrome, Firefox and Safari/iOS. Test save failures, expired sessions, deadline races and duplicate retries using dedicated non-production fixtures. If transport is incompatible, resolve it with the separately maintained backend before deployment.
4. Replace the temporary sprig, system script/serif fonts, cream/lavender tokens and any copy with the approved Canva design assets. Confirm font and artwork licensing. The initial SVG is a simple temporary botanical decoration, not the future MB monogram.
5. Run `npm ci`, `npx playwright install chromium`, then `npm run check`. Inspect mobile/tablet/desktop, keyboard access, physical iPhone and Android, text zoom and reduced motion. Browser tests emulate mobile in Chromium and do not substitute for Safari/iOS testing.
6. Review tracked changes for private data and secrets. Confirm generated `dist/` excludes mocks, development markers, docs and tooling. Production preview connects to the configured real endpoint; automated tests intercept API calls and never submit real RSVPs.

## Future Pages setup

- Build with `npm run build` and publish **only `dist/`** as the GitHub Pages artifact, using a future Pages workflow or a separate publishing branch. No runtime Node.js server is needed on Pages. The local server in `scripts/` is a development tool, not a deployed backend.
- `.nojekyll` is included. Relative frontend asset paths support a repository subpath as well as the eventual custom domain. There is no client-side route rewriting requirement.
- When explicitly ready to deploy, configure the existing repository's Pages settings. A future workflow should build/test the frontend and upload the static output; no Apps Script/backend deployments belong here.
- Add `rsvp.hogan2028.com` to Pages custom-domain settings at release time, include a `CNAME` with that exact hostname in the published artifact as required by the chosen publishing method, and arrange the DNS record/verification according to GitHub's then-current instructions. Do not change the apex domain or Canva's records. No `CNAME`, DNS change or Pages activation is included now.
- Require HTTPS and test the final domain before invitation QR codes are printed. Recheck the CSP `connect-src` domains for the agreed API. Never move session credentials to query parameters to work around CORS.
- Keep `robots.txt` and the HTML `noindex` metadata. They discourage indexing, not unauthorized access; backend authorization protects guest information. Do not deploy private spreadsheet files or exports alongside static assets.

After release, verify one test invitation end to end on the real origin, confirm successful persistence through the backend, ensure a rejected save never displays confirmation, and check the return link to https://hogan2028.com.
