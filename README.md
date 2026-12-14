# FairShare

כל האירועים של המשפחה במקום אחד. יש שני "כובעים", ובוחרים אחד מהם בפתיחת לוח:

- **זוג עם שני סבבים:** איפה הייתם בכל חג ושבת, מי הבא בתור לפי הסבב בין שתי המשפחות, ורשימת חתונות עם מתנות.
- **הורים מארחים:** מי מהילדים מגיע אליכם בכל חג, ארוחות שישי, ימי הולדת ואירועים. לכל משפחה של ילד/ה יש סבב משלה. הלוח הזה מנהל רק את הצד של ההורים, ולא מסונכרן עם הלוחות של הילדים.

אפשר להיות בכמה לוחות (למשל זוג שהם גם הורים מארחים). בכניסה בוחרים באיזה כובע נכנסים, ומחליפים מהכפתור בראש המסך.
אחרי פתיחת לוח ממלאים את ההיסטוריה של השנים האחרונות בטבלה אחת (שנה × חג), והסבב ממשיך משם. אפשר להשלים אותה גם אחר כך ("השלמת היסטוריה").
האפליקציה היא PWA (מתקינים אותה מהדפדפן למסך הבית), עם התחברות Google ושיתוף לפי קוד הצטרפות אחד. כל מי שמצטרף מקבל הרשאת צפייה, ומנהל הלוח קובע לכל אחד הרשאה (מנהל, עריכה או צפייה).

## מבנה

| מה | איפה |
|---|---|
| הלוגיקה: תאריכים, חגים, סבב, לוחות (בלי דפדפן, נבדקת ב־node) | `src/lib/` |
| שני סוגי הלוחות: `Board` המשותף, `KidsBoard` (זוג) ו־`ParentsBoard` (הורים) | `src/lib/board.js`, `src/lib/parents-board.js`, `src/lib/boards.js` |
| מצב האפליקציה וסנכרון חי עם Firestore | `src/store.js` |
| כל הקריאות ל־Firebase | `src/firebase.js` |
| מסכים, טופס ההוספה, מסך הפתיחה, כפתורים | `src/ui/` (המסכים ב־`src/ui/views/`) |
| עיצוב | `src/styles.css`, `index.html` |
| חוקי אבטחה (מי רואה ומי עורך) | `firestore.rules` |
| PWA (manifest, service worker, אייקונים) | `public/` |
| בדיקות | `tests/` |

**Vite** הוא כלי הפיתוח והבנייה. `npm run dev` מריץ את האפליקציה מקומית, ו־`npm run build` אורז אותה לתיקייה `dist` שעולה ל־Firebase Hosting.

## הקמה חד־פעמית של Firebase

1. ב־[Firebase Console](https://console.firebase.google.com) יוצרים פרויקט חדש.
2. **Authentication** ← Sign-in method ← מפעילים את **Google**.
3. **Firestore Database** ← Create database (Production mode, מיקום `eur3` או `europe-west1`).
4. Project settings ← General ← **Add app ← Web**. את ערכי ה־config מעתיקים לקובץ `.env.local` (מעתיקים את `.env.example` וממלאים).
5. ב־`.firebaserc` מחליפים את `your-firebase-project-id` במזהה הפרויקט.
6. מתקינים ומתחברים:
   ```bash
   npm install
   npm install -g firebase-tools
   firebase login
   ```

## פרישה (רק ידנית)

```bash
npm run deploy
```

הפקודה בונה את האפליקציה ומעלה את האתר ואת חוקי האבטחה. אין פרישה אוטומטית: דחיפה לגיטהאב לא משנה את האתר.
אחרי הפרישה הראשונה מוסיפים את הדומיין של האתר (`<project>.web.app`) ב־Authentication ← Settings ← Authorized domains, אם הוא לא שם כבר.

## מעבר מהגרסה הקודמת (ה־MVP)

1. נכנסים לאתר החדש, מתחברים עם Google ולוחצים "פתיחת לוח חדש למשפחה שלנו".
2. הגדרות ← נתונים ← **ייבוא מהגרסה הקודמת**, ובוחרים את קובץ ה־JSON שיוצא מה־MVP.
   הייבוא מעלה את שמות המשפחות, הצבעים, חוקי הסבב וכל הרישומים.
3. בהגדרות שולחים בוואטסאפ את קוד ההצטרפות, ואחרי שמישהו מצטרף קובעים לו הרשאה.

הקובץ עם הנתונים האמיתיים לא נשמר בריפו (התיקייה `migration/` מוחרגת ב־`.gitignore`).

## שרת בדיקות מקומי (פורט 5160)

בלי לגעת בנתונים האמיתיים, בשני טרמינלים:

```bash
npm run emu          # אמולטורים של Firebase (צריך Java)
npm run test-server  # http://localhost:5160
```

מהאייפון באותה רשת: `http://<כתובת המחשב>:5160`. "התחברות עם Google" בשרת הבדיקות מכניס ישר עם חשבון בדיקה מזויף (בלי מסך של Google). כל מכשיר מקבל חשבון משלו, כך שהמחשב והאייפון הם שני בני משפחה שונים.

## פיתוח מקומי עם אמולטורים

אפשר לעבוד בלי לגעת בנתונים האמיתיים. יוצרים את `.env.development.local` עם:

```
VITE_FIREBASE_API_KEY=demo-key
VITE_FIREBASE_AUTH_DOMAIN=demo-fairshare.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=demo-fairshare
VITE_FIREBASE_APP_ID=demo-app
VITE_USE_EMULATORS=1
```

```bash
firebase emulators:start --only auth,firestore --project demo-fairshare   # טרמינל 1
npm run dev                                                               # טרמינל 2
```

האמולטורים פעילים רק ב־`npm run dev`, ואף פעם לא בבנייה לפרודקשן.

## בדיקות

```bash
npm test            # הלוגיקה + חוקי האבטחה (מרים אמולטורים לבד)
npm run test:logic  # רק הלוגיקה, בלי אמולטורים
npm run test:ui     # בדיקות ממשק מלאות לשני הכובעים (צריך npm run emu + npm run test-server)
```
