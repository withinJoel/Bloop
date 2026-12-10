# Security

## Reporting a vulnerability

Please do not publish sensitive exploit details or credentials in a public issue. Contact the repository maintainer privately through the GitHub account or organization security reporting channel associated with this repository. Include affected files/versions, impact and reproduction details that do not expose real user data.

## Current security status

The Step 07 control plane handles admission, owner actions and signalling. Treat invitation fragments and every bearer or ticket as secrets. Disable body, URL fragment, header and frame capture in telemetry and proxies. Use a dedicated single-region Redis database, HTTPS and WSS on the configured origin. Never expose the local adapter to a network. Rotation stops new joins with the old link. Revocation cannot recall issued relay credentials or previously disclosed content. Browser transfer controls, hosted verification and security review remain pending.

Never commit credentials. Keep future service secrets server-side, use placeholders in `.env.example`, and review staged changes before committing.
