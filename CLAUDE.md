# FairShare: working rules

- Reply to the owner in Hebrew.
- After every code change: commit and push to GitHub (`main`). Do NOT deploy to the web.
- After every change, run a local test server on port 5160 so the owner can check it at http://localhost:5160:
  `npx vite --port 5160 --strictPort` (with the Firebase emulators, see README), or `npm run build && npx vite preview --port 5160 --strictPort`.
- Deploy to production (`npm run deploy`, https://fairshare-family.web.app) ONLY after the owner explicitly approves, every time.
- Never commit secrets or `migration/` (family data). The Firebase web config in `.env.production` is public and fine to commit.
- Tests: `npm test` (Firestore rules, needs Java for the emulator) and `node tests/ui-smoke.cjs` (emulators + vite running).
