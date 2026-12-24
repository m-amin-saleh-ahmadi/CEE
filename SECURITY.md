# Security Policy

## Reporting a vulnerability
Use GitHub's private vulnerability reporting / **Report a vulnerability** feature for this repository when available. Do not publish exploit details, credentials, personal information, or sensitive project data in public issues or discussions.

If private reporting is unavailable, contact the repository owner through https://github.com/m-amin-saleh-ahmadi

Include the affected component, impact, reproducible steps, and a suggested mitigation. Never include live token or secret values.

## Secret handling
- Never commit API keys, OAuth client secrets, personal access tokens, private keys, passwords, or production credentials.
- Store required credentials as GitHub Actions or environment secrets; prefer short-lived OIDC credentials where supported.
- Rotate exposed credentials immediately. Removing a secret from a file or Git history does not revoke it.
- Keep public datasets separate from private user data, unpublished research, and restricted project records.
