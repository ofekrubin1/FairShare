# FairShare: handoff notes

Context for a new Claude session picking up this project. The owner writes in Hebrew; answer in Hebrew.

## What it is
A family PWA: records where the family was each Jewish holiday, Shabbat and event, and predicts future years by rotation between two families (A and B). Also weddings (gift amount, RSVP status, venue), birthdays and "other" events. Sharing is by one join code per family board.

Stack: Vite + vanilla JS (`src/main.js`, `src/styles.css`, `index.html`), Firebase Auth (Google) + Firestore (`src/firebase.js`, `firestore.rules`). PWA files in `public/`.

## Where things stand
- GitHub: https://github.com/ofekrubin1/FairShare (`main`).
- Firebase project: `fairshare-family` (Spark, free). Google sign-in enabled, Firestore created in `me-west1`, web app registered; config in `.env.production`, CLI target in `.firebaserc`.
- Site: https://fairshare-family.web.app (the owner wanted fairshare.web.app, but that ID is taken).
- **Not deployed yet.** The owner approved the FIRST deploy straight to production (no data yet). Steps on the owner's PC (`C:\work\FairShare`): `npm install`, `npx firebase login` (the owner does this, it opens a browser), `npm run deploy`. After the first deploy, every later deploy needs explicit approval again.
- After deploy: the owner signs in, creates a board, and in Settings uses "ייבוא מהגרסה הקודמת" with `fairshare-import.json` (real family data; kept out of git, the owner has the file).

## Data model (Firestore)
- `households/{hid}`: `{owner, fam:{A:{n,c},B:{n,c}}, rules:{...}, hanN, demo, code, createdAt}`.
  - `rules[k]` or per-evening `rules[k_n]`: `alt` (alternates yearly), `A`, `B`, `none`.
  - `hanN`: Hanukkah "family gathering night" candle (1-8). Only that candle rotates (rule key `han`); other candles are only logged.
- `households/{hid}/members/{uid}`: `{role: admin|edit|view, name, email, at}`. Everyone joins as `view`; admins change roles. The owner can never be demoted or removed.
- `households/{hid}/events/{id}`: `{cat: hol|shab|wed|bday|fam, hol, n, date, host: A|B|home|oth, place, title, venue, gift, rsvp, note}`.
- `joinCodes/{CODE}`: `{hid}`. One code per board; admins can rotate it.

## Holiday logic (src/main.js)
- Hebrew dates via `Intl.DateTimeFormat('en-u-ca-hebrew')` build the `OCC` list of occurrences.
- Multi-evening holidays use `parts`: Rosh Hashana (2 evenings), Sukkot (eve / Simchat Torah), Pesach (Seder / Shvi'i shel Pesach). Hanukkah uses `nights:8`; `syncHan()` moves its occurrence to the chosen gathering candle.
- `rule(k,n)` -> `predict()` (alternation counts occurrences since the last A/B record) -> `status()`.
- Shabbat entries must be a Friday (the form shows an error otherwise).

## UI decisions the owner asked for (keep them)
- Tabs: תכנון (home), מה היה (history), הגדרות. The add button (+) is on the left.
- Home: soft hero card with a days countdown, upcoming holidays list (includes every holiday, e.g. Independence Day), upcoming weddings, Shabbat balance.
- History: underline tab filters (הכל/חג/שבת/חתונה/יום הולדת/אירוע אחר), a holiday dropdown under חג, עתידיות/ארכיון under חתונה. Only the last month of Shabbatot shows by default, with a "תצוגה ישנה יותר" button. A holidays-by-year table view with a sticky first column.
- Form: the 5 categories on one row; venue field ("איפה החתונה/האירוע", optional) for weddings and events.
- Settings: compact. Account row with logout at the top; each family has one colour dot that opens a palette; one rotation row per evening (Hanukkah: rule plus "באיזה נר נפגשים?"); one join code with WhatsApp and copy buttons; members with role select; small data links at the bottom (sample data, import, delete all).
- Landing: an SVG scene of a gentle hill with a few houses in perspective.

## Demo artifact (second copy)
A self-contained demo of the same app lives as a private Claude artifact owned by the owner (title "FairShare"): https://claude.ai/artifact/8P8J6z4anD4jdCBhP2UiJk. The owner leaves review comments on it. "תתקן את ההערות" means: read the artifact's unresolved comments, apply each fix to BOTH this repo and the artifact, test, publish the artifact, push the repo, and resolve the threads. The artifact's HTML is a single file that uses the artifact storage API instead of Firebase; read it with the artifact tools before editing.

## Testing
- `npm run emu` + `npm run test-server` -> http://localhost:5160 against the emulators (sign-in shows the emulator's fake Google account chooser).
- `npm test`: 7 Firestore rules tests.
- `tests/ui-smoke.cjs`: Playwright flow (create board, join with code as viewer, promote to editor, import `tests/sample-import.json`). Expects vite on port 5173.
