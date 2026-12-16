# Deploy Bloop to Vercel

On 16 December 2026 the [production site](https://bloop-flame.vercel.app/) returned HTTP 200 and served version `2026.1216.3`. Its client bundle contained the hybrid data protocol and the [health endpoint](https://bloop-flame.vercel.app/api/health) returned `ok`. See the [release checks](EvidencePack.md#hybrid-encryption-and-release-checks) for the tested commits and limits of that observation. For future deployments, reuse the existing Vercel project and confirm the production origin in **Settings → Domains**.

**Upgrading from an earlier client.** Both browsers must support `bloop-data-v1`. If an older tab cannot connect, let any active downloads finish, reload both browsers and create a fresh invitation. Confirm that the connection details show hybrid encryption for files and messages. Use a sample file to check the download separately from API health.

## Project and budget

1. Confirm permission for the intended use of hosted services and authorize Preview and Production changes separately. The [repository](https://github.com/withinJoel/Bloop) is public. Review tracked files, logs and screenshots before publishing updates. Keep service credentials in the deployment environment.
2. In the existing Vercel project, use the repository root, the Vite preset, and Node.js **24.x**. The repository pins the Node major via `package.json`. `vercel.json` runs `npm ci`, logs the build's Node version, builds to `dist`, rewrites `/join` to the app shell, and enables Fluid Compute. Check `v24.x` in the new build logs and confirm the Node runtime in the deployment's function details. [Vercel Node versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions) · [Fluid Compute](https://vercel.com/docs/fluid-compute)
3. Use an eligible personal or non-commercial **Vercel Hobby** project, a plain Upstash **Free** database with no payment method, and TURN off. Verify those plans in the actual account dashboards. Keep paid upgrades, add-ons, trials and paid Marketplace plans disabled. Vercel Hobby usage can be blocked when quotas are reached. Upstash Free currently lists 500,000 commands/month, 10 GB/month bandwidth and 250 MB storage in its plan summary. Commands above the monthly limit fail. Adding a payment method upgrades the Upstash account's free resources to pay-as-you-go. If the required no-overage terms or contest permission are unavailable, stop the hosted rollout. [Vercel Hobby](https://vercel.com/docs/plans/hobby) · [Vercel terms](https://vercel.com/legal/terms) · [Upstash pricing](https://upstash.com/pricing/redis) · [Upstash Free command failures](https://upstash.com/docs/redis/help/faq) · [Upstash upgrade rules](https://upstash.com/docs/redis/howto/upgrade-database)
4. In the Upstash console, select a single-region Free Redis database without read regions. Choose a primary near the Vercel Functions region where practical. Every function in a deployment uses the same HTTPS REST endpoint and read/write token, including `/api/signal`. Redis holds TTL-bound admission and signalling state. Keep Preview isolated from Production with a separate verified Free database if available and permitted. Upstash lists one Free database per account. If you lack isolated no-overage Redis, keep Preview testing local until you have an eligible isolated store. [Redis consistency](https://upstash.com/docs/redis/features/consistency)
5. Watch Vercel Usage and Upstash command and bandwidth use during controlled testing. Idle signalling still polls Redis and open sockets use function resources. Stop admitting new testers early and end open test rooms if headroom is low. The app has request limits and expiring grants but cannot enforce a provider billing cap. Store errors deny new authorization, and active sharing stops as its grants expire. [Free-tier failure mode](Architecture.md#free-tier-failure-mode)

## Vercel environment variables

Enable **Automatically expose System Environment Variables**. The runtime uses `VERCEL=1` and, for the generated Preview origin, `VERCEL_ENV` and `VERCEL_URL`. Set only the matching environment or authorized Preview branch. Keep provider credentials in server-side settings. Use the **Secret** type for credentials, and keep values out of `VITE_` variables, Git, command arguments, logs and screenshots. Make a new deployment after any environment change. [Vercel system variables](https://vercel.com/docs/environment-variables/system-environment-variables) · [Config and Secret types](https://vercel.com/changelog/environment-variables-now-use-config-and-secret-types)

| Variable | Preview | Production |
| --- | --- | --- |
| `BLOOP_STORE` | `redis` | `redis` |
| `BLOOP_ORIGIN` | Omit when `VERCEL_URL` is available and both devices use the exact generated deployment URL. If Standard Deployment Protection prevents use of `VERCEL_URL`, configure an exact authorized Preview alias for that branch and use it on both devices. | Set the exact canonical `https://` origin from **Domains**. Use the same origin on both devices. |
| `UPSTASH_REDIS_REST_URL` | Preview database's HTTPS REST URL | Production database's HTTPS REST URL |
| `UPSTASH_REDIS_REST_TOKEN` | Preview read/write REST token, Secret | Production read/write REST token, Secret |
| `TURN_ZERO_OVERAGE_APPROVED` | `false` | `false` |
| `TURN_URL`, `TURN_SHARED_SECRET` | Omit | Omit |

Use an origin without a trailing slash, path, query or fragment. The app checks the HTTPS protocol, request host and browser origin. An alias different from the configured origin can serve the static shell and still deny session creation or signalling. `.gitignore` excludes local environment files from Git and `.vercelignore` excludes them from Vercel CLI uploads. [Vercel upload exclusions](https://vercel.com/docs/deployments/vercel-ignore)

With a current, authenticated Vercel CLI, link to the existing project and list environment variable names. To set a new value from CMD, use `vercel env add` and enter the value interactively. Use `vercel env update` for an existing key, or edit it in the dashboard. Use the dashboard for branch-scoped values.

```cmd
cd /d D:\Projects\Bloop
vercel whoami
vercel link
vercel env ls preview
vercel env ls production
```

```cmd
vercel env add BLOOP_STORE preview
vercel env add UPSTASH_REDIS_REST_URL preview
vercel env add UPSTASH_REDIS_REST_TOKEN preview --type secret
vercel env add TURN_ZERO_OVERAGE_APPROVED preview
vercel env add BLOOP_STORE production
vercel env add BLOOP_ORIGIN production
vercel env add UPSTASH_REDIS_REST_URL production
vercel env add UPSTASH_REDIS_REST_TOKEN production --type secret
vercel env add TURN_ZERO_OVERAGE_APPROVED production
```

### Optional TURN

**Keep TURN off for this release.** Set `TURN_ZERO_OVERAGE_APPROVED=false` and omit the URL and secret. STUN helps browsers find a direct route. Some carrier, office and school networks prevent that route. Retry on another permitted network. If necessary, demonstrate the local build with two profiles and describe the limitation.

**Provider check, 14 December 2026.** These are published terms. The deployed account settings were not inspected. TURN can relay encrypted file and media traffic. Several recipients can multiply billable traffic, and measured traffic can include overhead.

| Option | Allowance and what happens next | Fit for Bloop |
| --- | --- | --- |
| [Xirsys Developer](https://xirsys.com/pricing) | 500 MB of relay traffic per month, hard stop until the first of next month or an upgrade. STUN continues. After 30 days the account stays free with one testing region and two channels. [FAQ](https://xirsys.com/faq) | Best candidate for a small private trial. Two 256 MiB transfers alone exceed 500 MB if fully relayed. Confirm the Developer cap and eligibility under the [terms](https://xirsys.com/terms). Its [temporary credentials API](https://docs.xirsys.com/?pg=api-turn) needs a separate integration. |
| [Cloudflare Realtime](https://developers.cloudflare.com/realtime/sfu/platform/pricing/) | First 1,000 GB/month shared with SFU, then USD 0.05 per GB of billable egress. 100 GB over costs USD 5 before tax. | No documented TURN hard stop. [Spending limits](https://developers.cloudflare.com/billing/manage/spend-management/) cover Workers and Durable Objects. Alerts allow continued usage. [Credential issuance](https://developers.cloudflare.com/realtime/turn/generate-credentials/) also differs. |
| [Metered](https://www.metered.ca/pricing) | The pricing page lists a 500 MB monthly trial including ingress and egress. [Open Relay](https://www.metered.ca/tools/openrelay/) advertises 20 GB/month. | Verify which offer applies and what happens to existing traffic. [Project quotas](https://www.metered.ca/docs/turn-rest-api/project/index/) can disable credentials, but zero means unlimited. No account-wide zero-bill guarantee verified. |
| [Twilio](https://www.twilio.com/en-us/stun-turn/pricing) | Mumbai TURN lists USD 0.60/GB. | Metered traffic. No suitable recurring free relay verified. |
| [Self-hosted coturn](https://github.com/coturn/coturn/wiki/turnserver) | The operator supplies the server, public networking and bandwidth. | Matches the [current issuer](../server/Turn.js). Hosting and egress still need enforceable zero-cost ceilings. |

The issuer signs credentials locally for up to five minutes, bounded by room expiry. The approval flag and short lifetime cannot cap bytes or provider charges. Never put a managed provider’s API key in `TURN_SHARED_SECRET`. Before any future trial, confirm no paid fallback or automatic upgrade, get explicit authorization, and verify credential expiry, relay selection, quota refusal and direct-only fallback in isolation. No relay account or plan change is required for the local demo.

Private [GitHub Actions](https://docs.github.com/en/billing/concepts/product-billing/github-actions) also consumes quota. Without a valid payment method, GitHub blocks usage after included quota. With one, check blocking budgets before adding runs. Keep hosted monitoring within verified Vercel, Redis and automation allowances.

## Preview and Production

1. Preview the reviewed checkout with `vercel deploy` after Preview authorization. Open the configured Preview origin on two authorized devices and retain deployment protection. A connected Git integration can also deploy a non-production branch. If pushing `main` could deploy automatically, disable automatic Production domain assignment in the Vercel project first or wait for approval of that rollout. [Vercel Git deployments](https://vercel.com/docs/git) · [Manual domain assignment](https://vercel.com/docs/deployments/promoting-a-deployment)
2. Run the smoke checks below on Preview. Once approved for Production, stage the same reviewed checkout with `vercel deploy --prod --skip-domain`. Check the build logs and `/api/health` through the staged URL if you have access. The fixed Production origin means create and signalling must be exercised on the canonical domain after promotion. If Git already staged the same commit, use that deployment instead. [Staged deployment commands](https://vercel.com/docs/cli/deploying-from-cli)
3. Promote the staged deployment with `vercel promote` followed by its actual deployment URL or ID. Repeat smoke checks on the canonical Production domain. If a blocking regression appears, use the project's rollback controls and recheck the active domain. Use synthetic data and end the test rooms when finished.

## Hosted smoke checks

From CMD, paste the exact approved HTTPS origin at the prompt. Repeat for each authorized environment. A protected Preview may need browser access first. Run the optional Node smoke only if the environment permits the CLI to reach its API. Keep deployment protection in place and use the browser checks when CLI access is unavailable.

```cmd
cd /d D:\Projects\Bloop
set "BLOOP_TEST_ORIGIN="
set /p "BLOOP_TEST_ORIGIN=Approved HTTPS origin without trailing slash: "
set "BLOOP_TEST_GUEST_ORIGIN="
curl.exe -sS -i "%BLOOP_TEST_ORIGIN%/api/health"
curl.exe -sS -I "%BLOOP_TEST_ORIGIN%/join"
node --test tests/integration/Live.test.js
set "BLOOP_TEST_ORIGIN="
```

1. **HTTPS and Redis.** Confirm valid HTTPS, `/join` loads the welcome or invitation shell, and `/api/health` returns HTTP 200 with `{"status":"ok"}` and `Cache-Control: no-store`. Health proves Redis PING. Create a live link and look for HTTP 201, then join and approve from a second browser. Verify both browsers get a `101` upgrade on WSS `/api/signal`. This exercises Redis writes and signalling delivery. For 503, check the environment scope, HTTPS origin, Upstash token and quota, then redeploy after correcting settings. [503 troubleshooting](TestGuide.md#if-the-hosted-create-live-link-action-returns-503)
2. **Separate-network transfer.** Keep the owner on Wi-Fi and use cellular data for the recipient with Wi-Fi off. Share a small synthetic file. Choose **Download** beside it and compare the saved file with the original (for example, `certutil -hashfile "filename" SHA256` on Windows). Record the selected ICE path or `Route unknown` if stats are unavailable. Use another permitted network if direct ICE fails.
3. **Reconnect.** Choose a link life of at least 15 minutes. Keep both browsers active for more than five minutes. Look for a fresh WSS connection after rollover and verify sharing or messages still work. Then briefly switch the recipient's network and record whether Bloop restores the session or offers retry. A socket stays pinned to one Vercel Function invocation and closes at its configured limit, 300 seconds for `/api/signal`. A reconnect can land on a different instance. [Vercel WebSocket behavior](https://vercel.com/docs/functions/websockets) · [Function limits](https://vercel.com/docs/functions/limitations)
4. **Password and expiry.** On a fresh invite with password and approval enabled, try a wrong password and confirm the recipient stays out and the owner sees the failed attempt. Use the correct password, confirm the recipient waits for approval and only then sees the granted files. In a fresh five-minute session, keep both pages active through expiry. Verify access and active sharing end and a new join via the expired invite fails. Also test **Stop** from the owner.
5. **Calls.** On the two networks, accept a voice call, verify audio both ways and mute. Allow camera for video, then try the browser's screen picker where supported. End the call and check that the browser's camera, microphone and screen-sharing indicators clear. Repeat permission denial once and record what Bloop displays.

Start with current desktop Chrome or Edge. Check desktop Firefox and Safari, Android Chrome and iPhone Safari separately before claiming support. Some browsers apply different rules to same-origin WSS under `connect-src 'self'`. Record any CSP rejection from the browser console. Mobile background suspension, screen and system-audio capture, permissions and storage can vary. Senders must stay present. Large files depend on browser storage and write APIs, and multiple recipients share the sender's upload. [Browser and transfer limits](../README.md#browser-support-and-practical-limits) · [CSP WebSocket compatibility](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/connect-src)

Report the actual deployment URL, Git commit, HTTP and WSS status, browser and OS versions, network types, and what each check did. Keep invite URLs, credentials, raw SDP, ICE addresses and private data out of the report. These smoke checks do not establish cross-instance failover or guarantee service availability or zero cost.
