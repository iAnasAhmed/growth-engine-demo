# Kiln Growth Engine: one journey, three self-hosted tools

[![CI](https://github.com/iAnasAhmed/growth-engine-demo/actions/workflows/ci.yml/badge.svg)](https://github.com/iAnasAhmed/growth-engine-demo/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

A standalone demo that follows one customer from a social post to a follow-up email. Each step runs on a real self-hosted open-source tool, and the engine marks a step done only when that tool confirms it.

| Step | Tool | What happens |
|---|---|---|
| 1 · Post | **Postiz** | Shows the latest scheduled or published post |
| 2 · Visit | **OpenPanel** | The click is tracked with UTM tags, then read back to confirm it was stored |
| 3 · Lead | **OpenPanel** | The sign-up is tracked as a lead, with no personal data in analytics |
| 4 · Follow-up | **useSend** | A welcome email is sent and followed until it is delivered |

- All keys stay on the server (`/api/post`, `/api/visit`, `/api/lead`, `/api/confirm`, `/api/email`, `/api/counts`).
- Input is validated and sign-ups are rate-limited.
- If a tool is not running, its step shows as offline and the rest of the journey still works.

## Run

1. Run the tools you want locally: Postiz, OpenPanel and useSend. Each one has its own demo repo with setup notes.
2. Copy `.env.example` to `.env.local` and fill in the keys:
   - a Postiz public API key;
   - an OpenPanel **write** client with a secret, plus a **read** client for the same project;
   - a useSend sending key and a verified from-address.
3. `npm install` then `npm run dev`. Open http://127.0.0.1:5183.

Demo only: in local dev the email is caught by a test mail server and never reaches a real inbox.
