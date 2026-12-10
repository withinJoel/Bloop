# Security

## Reporting a vulnerability

Please do not publish sensitive exploit details or credentials in a public issue. Contact the repository maintainer privately through the GitHub account or organization security reporting channel associated with this repository. Include affected files/versions, impact and reproduction details that do not expose real user data.

## Current security status

Bloop is not yet implemented or ready for production use. `Blueprint.html` and `Docs/` describe intended requirements, not audited controls. Do not send real sensitive files or rely on the planned privacy/security properties until implementation and review are complete.

Never commit credentials. Keep future service secrets server-side, use placeholders in `.env.example`, and review staged changes before committing.
