# GitHub Pages deployment

Production URL: **https://rsvp.hogan2028.com**. Repository: [bhogan561/WeddingWebsite](https://github.com/bhogan561/WeddingWebsite).

The project owner has confirmed that the current frontend and separately maintained Apps Script backend have passed manual live integration testing, including the phone-based RSVP contract. Deployment is authorized. The earlier backend incompatibility is resolved. This document describes the checked-in deployment workflow; a successful GitHub Actions run and domain/HTTPS checks are still required to confirm a public release. The existing Canva website at https://hogan2028.com remains independent.

## Repository setup

1. In [Settings > Pages](https://github.com/bhogan561/WeddingWebsite/settings/pages), set **Build and deployment > Source** to **GitHub Actions**. Do this before the first workflow run: `configure-pages` expects Pages to be enabled already; this workflow does not supply an administrative enablement token.
2. Ensure repository/organization Actions settings permit the official `actions/*` actions used by the workflow. No personal access token, custom secret or broad repository-wide write permission is required; the workflow defines job-specific permissions.
3. In [Settings > Environments](https://github.com/bhogan561/WeddingWebsite/settings/environments), use the **github-pages** environment. GitHub can create it on the first deployment. Restrict deployment branches to **main**; retain any existing environment protection rules. The workflow also skips manual runs on other branches.
4. Configure the custom domain and arrange the single DNS record below. After certificate provisioning completes, enable **Enforce HTTPS**.
5. Commit and push `.github/workflows/deploy.yml` and the accompanying documentation to **main** to make the workflow available and trigger an automatic run. Monitor the [Actions tab](https://github.com/bhogan561/WeddingWebsite/actions).

Repository settings and external DNS state are not established merely by adding this file. Confirm them in GitHub and with the DNS administrator before treating the custom domain as live.

## What the workflow publishes

[`.github/workflows/deploy.yml`](../.github/workflows/deploy.yml), named **Deploy RSVP to GitHub Pages**, contains two Ubuntu jobs:

1. **build** checks out the selected `main` commit, selects Node.js 22, installs locked dependencies with `npm ci`, installs Playwright Chromium and required system packages with `npx playwright install --with-deps chromium`, and runs **`npm run check`**. That existing command runs all unit tests, the production build and desktop/mobile browser tests. Only after every check succeeds does the job configure Pages and upload the generated **`dist/`** artifact.
2. **deploy** depends on the successful build job and deploys that artifact to the **github-pages** environment using the official Pages deployment action. Its environment URL comes from the action's `page_url` output.

The official actions are `actions/checkout@v7`, `actions/setup-node@v7`, `actions/configure-pages@v6`, `actions/upload-pages-artifact@v5` and `actions/deploy-pages@v5`. Their supported release lines were checked against the official action repositories when this workflow was prepared. The actions' own Node runtime is independent of the Node.js 22 version selected for project commands; GitHub-hosted Ubuntu runners support them.

The build job receives only `contents: read` and `pages: read`. The deployment job receives only `pages: write` and `id-token: write`. Other token permissions default to none. The deployment token is GitHub's built-in token; backend credentials are never supplied to Actions. The `github-pages` concurrency group with `cancel-in-progress: false` prevents overlapping runs and lets an active deployment finish. Newer triggers can replace a pending run.

A failing dependency install, browser install, test or build blocks artifact upload and deployment. There is no `continue-on-error` or unconditional deployment step. Automated browser tests intercept the API with fictional responses and block external network traffic; CI never authenticates real guests or submits real RSVPs.

`dist/` is generated from the fixed allowlist in `scripts/build.mjs`. Only that directory is uploaded; repository files, mock fixtures, development modules, tests, test reports, docs, tooling and private data are excluded. Hidden files are enabled for artifact packaging solely to retain the allowlisted `.nojekyll`. No local server or runtime backend is deployed. Local mock mode on port **4173**, live mode on **4175**, and production preview on **4174** remain available.

The deployed Apps Script endpoint and centralized transport stay unchanged. The frontend deadline remains `null`; backend `rsvpOpen` and save-time errors remain authoritative, including administrative overrides. `robots.txt`, `noindex` metadata, CSP, referrer policy and existing security settings are copied unchanged into the production artifact. No Apps Script, spreadsheet or other hosting infrastructure is created or modified.

## Automatic and manual deployment

Every push to **main** starts this workflow. Ordinary feature-branch pushes do not trigger deployment. Checks run before publishing each revision; an existing public site remains in place if the new build fails.

To deploy manually:

1. Open [Actions](https://github.com/bhogan561/WeddingWebsite/actions).
2. Select **Deploy RSVP to GitHub Pages**.
3. Click **Run workflow**, choose **main**, and start the run.
4. Watch both jobs and open the environment URL from the completed deployment.

The workflow must exist on the default branch before GitHub shows the manual-run control. Selecting another branch skips the build and dependent deployment. Manual execution runs the same checks as a push; it does not bypass failures. To retry a transient runner/service failure, rerun the failed workflow in Actions after inspecting its logs.

## Custom domain and DNS

Save **rsvp.hogan2028.com** under the repository's **Settings > Pages > Custom domain**. Configure the domain in GitHub before pointing DNS at Pages. With this custom Actions workflow, a repository or artifact **CNAME file is not required**; the domain is managed in repository settings.

The DNS administrator should configure exactly:

| Type | Name | Value |
| --- | --- | --- |
| CNAME | rsvp | bhogan561.github.io |

The target is the account's GitHub Pages hostname, without a scheme, repository path or trailing slash. It is not `bhogan561.github.io/WeddingWebsite`. Resolve any conflicting record for the `rsvp` label without changing the apex domain or Canva's records. Do not change GoDaddy DNS or the Canva site as part of repository preparation.

Wait for DNS propagation and GitHub's DNS/certificate checks, then enable **Enforce HTTPS**. Confirm that https://rsvp.hogan2028.com loads the published site and its assets over HTTPS. Domain ownership verification, if GitHub requests it, belongs in the account's Pages settings and should be coordinated separately with the domain administrator.

## Production verification

After the first successful deployment:

- Check the custom URL, HTTPS, mobile layout, keyboard navigation, return button to https://hogan2028.com, and absence of the development banner.
- Confirm `robots.txt`, `noindex` metadata and security settings are present. Confirm development/mock URLs return 404 and the deployment artifact contains only the allowlisted frontend files.
- Repeat anonymous Apps Script transport/redirect/CORS checks from the production origin in supported browsers, including Safari/iOS. Use only backend-approved fictional invitations for name-only lookup and any explicitly authorized test save; do not submit real guest responses.
- Check one-request lookup/re-verification, phone normalization and privacy omissions, draft restoration, failed-save behavior, backend closure/override behavior, idempotent retries and explicit save acknowledgements when repeating integration regression checks. Prior manual live integration has passed; production-origin checks confirm the new hosting origin.

Physical-device, DNS, certificate and first GitHub-hosted workflow results cannot be inferred from local automated tests.

## Troubleshooting

| Symptom | Check and resolution |
| --- | --- |
| Workflow does not start or manual control is missing | Confirm the file is at `.github/workflows/deploy.yml` on `main`, Actions is enabled, and a push/manual trigger was used. |
| Manual run is skipped | Choose `main`; other branches are intentionally excluded. |
| `npm ci` fails | Inspect the log for registry/runner failures or a lockfile mismatch. Reproduce with the supported Node version; keep `package.json` and `package-lock.json` consistent. |
| Chromium cannot launch | Confirm the Playwright install step includes `--with-deps chromium` and passed. Reproduce using `npm run check`; do not bypass browser tests. |
| Unit/browser/build check fails | Inspect the failing step and fix the failure before retrying. Browser tests must keep real API traffic intercepted. The existing production site is not replaced. |
| Configure Pages reports missing site or forbidden access | Select **GitHub Actions** in Pages settings and confirm Actions policy permits the official actions and the build job's Pages read permission. |
| Deployment is waiting or rejected | Check the `github-pages` environment's deployment-branch/protection rules and the deploy job's `pages: write` and `id-token: write` permissions. |
| Deployment cannot find an artifact | Confirm build succeeded and uploaded `dist/` under the default `github-pages` artifact name. Keep `needs: build`; rerun the complete workflow if the artifact expired. |
| Custom domain returns 404, points elsewhere or fails DNS checks | Confirm the domain is saved on this repository and the DNS record is `CNAME rsvp -> bhogan561.github.io`. Wait for propagation; coordinate conflicts with the DNS administrator. |
| HTTPS is unavailable | Confirm GitHub's DNS check succeeds and the certificate is provisioned, then enable **Enforce HTTPS**. |
| Page loads but assets or API calls fail | Inspect browser Network/Console and the published artifact. Confirm relative asset paths, the unchanged API endpoint and CSP, and readable anonymous responses across Apps Script redirects. Never work around CORS by exposing credentials in URLs. |

To roll back an application regression, revert the faulty change on `main` and push the revert. The normal workflow reruns all checks and deploys the rebuilt static artifact. Keep rollback and subsequent changes in this existing repository.

References: [GitHub Pages custom workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages), [publishing source configuration](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site), [custom domain configuration](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site), and the official [checkout](https://github.com/actions/checkout/releases), [setup-node](https://github.com/actions/setup-node/releases), [configure-pages](https://github.com/actions/configure-pages/releases), [upload-pages-artifact](https://github.com/actions/upload-pages-artifact/releases), [deploy-pages](https://github.com/actions/deploy-pages/releases) release histories.
