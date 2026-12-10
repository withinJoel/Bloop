# Security

## Reporting a vulnerability

Please do not publish sensitive exploit details or credentials in a public issue. Contact the repository maintainer privately through the GitHub account or organization security reporting channel associated with this repository. Include affected files/versions, impact and reproduction details that do not expose real user data.

## Current security status

Bloop currently serves a static welcome screen and an HTTP health check. The sharing controls in `Blueprint.html` and `Docs/` are design requirements pending implementation and review.

Never commit credentials. Keep future service secrets server-side, use placeholders in `.env.example`, and review staged changes before committing.
