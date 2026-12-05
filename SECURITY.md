# Security Policy

## Supported Versions

Currently supported versions of **LeafTask** for security fixes and updates:

| Version | Supported          |
| ------- | ------------------ |
| 1.0.x   | :white_check_mark: |
| < 1.0   | :x:                |

## Reporting a Vulnerability

If you discover a security vulnerability in **LeafTask** (such as authentication issues, database query risks, or unintended data exposure), please report it responsibly:

- **How to Report:** Open a private report via GitHub Security Advisories if enabled on the repository, or open a GitHub Issue marked clearly as `security` for non-sensitive bugs or hardening suggestions (avoid posting exploit details or sensitive credentials publicly).
- **Response & Updates:** You can expect an initial acknowledgment and status update within **7 days** of reporting.
- **If Accepted:** The issue will be triaged, reproduced locally against `Backend/`, `DataBase/leaf.db`, and `Frontend/`, and addressed in a patch or upcoming release with credit given to the reporter if desired.
- **If Declined:** If the report is out of scope, already known, or not reproducible as a security issue, you will receive a clear explanation of why no patch is being issued.

> **Note:** LeafTask is currently designed as a local/student full-stack project (`http://localhost:3000` with SQLite). Avoid using real production credentials or sensitive personal data while testing locally.
