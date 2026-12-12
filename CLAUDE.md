# FairShare: working rules

Read `docs/HANDOFF.md` first: it has the full project context (what was built, decisions, current state, next steps).

- Reply to the owner in Hebrew.
- After every code change: commit and push to GitHub (`main`). Do NOT deploy to the web.
- After every change, run the local test server on port 5160 so the owner can check it at http://localhost:5160.
  It runs against the Firebase emulators (no real data): `npm run emu` in one terminal, `npm run test-server` in another.
- Deploy to production (`npm run deploy`, https://fairshare-family.web.app) ONLY after the owner explicitly approves, every time.
- Never commit secrets or `migration/` (family data). The Firebase web config in `.env.production` and the demo config in `.env.emulator` are public and fine to commit.
- Tests: `npm test` (Firestore rules; needs Java for the emulator) and `node tests/ui-smoke.cjs` (needs `npm run emu` and `npx vite --port 5173` running, and Playwright).
- Keep both copies in step when the owner asks for a UI fix: this repo, and the demo artifact (see HANDOFF).
