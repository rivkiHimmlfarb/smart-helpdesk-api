<div dir="rtl">

# Smart Helpdesk Client

ממשק React (Vite) לקריאות שירות — SPA קלאסי. רץ על פורט 5173 ומעביר בקשות `/api` לשרת ה-Node על 3000 דרך הפרוקסי ב-`vite.config.js`.

## מבנה

```
client/
├─ index.html                 # נקודת הכניסה של Vite
├─ vite.config.js             # פלאגין React + פרוקסי /api
└─ src/
   ├─ main.jsx                # createRoot
   ├─ App.jsx                 # מסך ראשי: טופס, רשימה, פרטים
   ├─ styles.css              # עיצוב — RTL
   ├─ labels.js               # תוויות עבריות ל-enums, פורמט תאריך, הודעות שגיאה
   ├─ useTickets.js           # hook: רשימה, עימוד, סינון, ביטול בקשה
   ├─ api/
   │  └─ helpdesk.service.js  # לקוח HTTP (fetch + ApiError)
   └─ components/
      ├─ TicketForm.jsx       # יצירת קריאה
      ├─ TicketTable.jsx      # טבלת קריאות
      ├─ TicketDetail.jsx     # פרטים, עדכון סטטוס/דחיפות, מחיקה
      └─ FieldErrors.jsx      # שגיאות ולידציה לכל שדה
```

## הרצה

דרוש שרת ה-API על פורט 3000 (מתיקיית השורש: `npm run dev`), ואז:

```bash
cd client
npm install
npm run dev        # http://localhost:5173
```

## בנייה לפרודקשן

```bash
cd client
npm run build      # פלט ב-client/dist
npm run preview    # תצוגה מקדימה של ה-build
```

הבנייה מייצרת `dist/` סטטי. הגשתו בפועל (למשל מ-Express או מ-web-server) מחוץ לאחריות ה-SPA הזה — בפרודקשן יש להגיש גם את `index.html` לכל נתיב (fallback ל-SPA).

## משתני סביבה

ראו `.env.example`. העתיקו ל-`.env.local` לפי הצורך:

- `VITE_API_BASE_URL` — בסיס ה-API. ריק/`/api` = יחסי לאותו origin (הפרוקסי מטפל בו בפיתוח).

## חוזה מול השרת

הלקוח לא מגדיר סכמות מחדש. מקור האמת הוא ה-OpenAPI של השרת (`/openapi.json`). הטסט `tests/integration/client-server.test.js` בשורש הפרויקט מריץ את `helpdesk.service.js` מול שרת אמיתי, כדי ששינוי חוזה בשרת ישבור את הטסט.

</div>
