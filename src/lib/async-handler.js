/**
 * עוטף handler אסינכרוני כך שדחייה שלו תעבור ל-next(err).
 *
 * למה זה נדרש: ב-Express 4, דחייה של promise שמוחזר מ-middleware אינה נתפסת
 * אוטומטית — היא הופכת ל-unhandledRejection. ב-server.js יש מאזין ל-
 * unhandledRejection, ולכן כל שגיאת דומיין שנזרקת מ-handler אסינכרוני
 * (למשל ConflictError) הייתה מפילה את הפרויסס במקום להחזיר 409.
 * ב-Express 5 ההתנהגות הזו תוקנה, והעטיפה כאן הופכת למיותרת אך לא מזיקה.
 *
 * @template {import('express').RequestHandler} H
 * @param {H} handler
 * @returns {import('express').RequestHandler}
 */
export function asyncHandler(handler) {
  return function wrapped(req, res, next) {
    try {
      const result = handler(req, res, next);
      if (result && typeof result.then === 'function') result.catch(next);
    } catch (err) {
      // שגיאה סינכרונית — Express 4 תופס אותה לבד, אבל המרה אחידה לא מזיקה
      next(err);
    }
  };
}
