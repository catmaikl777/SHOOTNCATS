# VIBE.md — Project Testing Guidance

> Edit this file with your project's details. Vibe Test reads it automatically on every run.

## Authentication
Unknown until detected. If authentication is required, describe the test-safe sign-in method here.

## Never Automate
- delete account
- cancel subscription
- [data-testid="danger-zone"]

## Known Flaky
- /notifications (if WebSocket dependent)

## Notes
- Add any project-specific testing notes here
- Add authentication details only after confirming the app's actual sign-in flow
