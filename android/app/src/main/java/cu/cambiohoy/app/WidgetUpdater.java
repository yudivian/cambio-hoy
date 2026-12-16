package cu.cambiohoy.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Widgets verticales 2×2. Cada valor muestra su propia fuente y su propia fecha:
 * - valor grande: última observación real de la fuente principal + «CUP · fecha»;
 * - línea secundaria: última observación real de la otra fuente + su fecha;
 * - pie: «Actualizado · {hora}» (solo hora del último intento; sin fecha general), con ⚠ si la
 *   sincronización no quedó ok o falta el dato de hoy en alguna fuente.
 * No se muestra brecha en los widgets: la brecha solo aparece en la app, calculada en la última
 * fecha con datos de ambas fuentes.
 */
final class WidgetUpdater {
  private WidgetUpdater() {}

  static final class CurData {
    String etDate, bccDate;
    Double etVal, etChange, bccVal, bccChange;
  }

  static CurData load(Db db, String cur) {
    CurData c = new CurData();
    List<Db.Et> et = db.etByCur(cur);
    if (!et.isEmpty()) {
      Db.Et last = et.get(et.size() - 1);
      c.etDate = last.d;
      c.etVal = last.v;
      if (et.size() >= 2) c.etChange = last.v - et.get(et.size() - 2).v;
    }
    List<Db.Bcc> bccAll = db.bccByCur(cur);
    List<Db.Bcc> bcc = new ArrayList<>();
    for (Db.Bcc r : bccAll) if (r.especial != null) bcc.add(r);
    if (!bcc.isEmpty()) {
      Db.Bcc last = bcc.get(bcc.size() - 1);
      c.bccDate = last.d;
      c.bccVal = last.especial;
      if (bcc.size() >= 2) c.bccChange = last.especial - bcc.get(bcc.size() - 2).especial;
    }
    return c;
  }

  /** Formato español: punto para miles y coma para decimales (970,00 · 1.010,00). */
  static String fmt(Double v) {
    if (v == null) return "—";
    double x = v.doubleValue();
    boolean neg = x < -1e-12;
    x = Math.abs(x);
    String s = String.format(Locale.US, "%.2f", x);
    int dot = s.indexOf('.');
    String intPart = s.substring(0, dot), dec = s.substring(dot + 1);
    StringBuilder sb = new StringBuilder();
    int n = intPart.length();
    for (int i = 0; i < n; i++) {
      if (i > 0 && (n - i) % 3 == 0) sb.append('.');
      sb.append(intPart.charAt(i));
    }
    return (neg ? "−" : "") + sb + "," + dec;
  }

  static String chgText(Double chg) {
    if (chg == null) return "";
    if (Math.abs(chg) < 0.005) return "— " + fmt(0.0);
    if (chg > 0) return "▲ " + fmt(chg);
    return "▼ " + fmt(-chg);
  }

  private static int chgColor(Context ctx, Double chg) {
    if (chg == null || Math.abs(chg) < 0.005) return ctx.getColor(R.color.flat);
    return chg > 0 ? ctx.getColor(R.color.up) : ctx.getColor(R.color.down);
  }

  /** Fecha junto al valor principal: "· 16 dic" (el "CUP" va en su propia vista). */
  private static String dateText(String date, String lang) {
    if (date == null) return "";
    return "· " + TimeUtil.shortDate(date, lang);
  }

  /** Fecha del valor principal en el widget individual: "Dato del 16 dic" / "Data from Dec 16". */
  private static String singleDateText(String date, String lang) {
    if (date == null) return "";
    boolean en = "en".equals(lang);
    return (en ? "Data from " : "Dato del ") + TimeUtil.shortDate(date, lang);
  }

  /** Línea de la otra fuente con su PROPIA fecha. */
  static String secondText(CurData c, boolean primaryBcc, String lang) {
    if (primaryBcc) {
      if (c.etVal == null) return "El Toque —";
      return "El Toque " + fmt(c.etVal) + (c.etDate != null ? " · " + TimeUtil.shortDate(c.etDate, lang) : "");
    }
    if (c.bccVal == null) return "BCC —";
    return "BCC " + fmt(c.bccVal) + (c.bccDate != null ? " · " + TimeUtil.shortDate(c.bccDate, lang) : "");
  }

  /** Pie (etiqueta): solo indica que es la hora de actualización; sin fecha general. */
  private static String updatedLabelText(long attempt, String lang) {
    boolean en = "en".equals(lang);
    if (attempt <= 0) return en ? "Tap to update" : "Toca para actualizar";
    return en ? "Updated" : "Actualizado";
  }

  /** Pie (hora): hora del último intento, con ⚠ si la sincronización no quedó ok o falta el dato de hoy. */
  private static String updatedTimeText(long attempt, boolean warn) {
    if (attempt <= 0) return "";
    return "· " + TimeUtil.hhmm(attempt) + (warn ? " ⚠" : "");
  }

  private static PendingIntent openApp(Context ctx) {
    Intent i = new Intent(ctx, MainActivity.class);
    i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT
        | Intent.FLAG_ACTIVITY_SINGLE_TOP);
    return PendingIntent.getActivity(ctx, 2001, i,
        PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
  }

  static void updateAll(Context ctx) {
    AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
    if (mgr == null) return;
    int[] a = mgr.getAppWidgetIds(new ComponentName(ctx, CambioWidget.class));
    if (a != null && a.length > 0) updateCombined(ctx, mgr, a);
    int[] b = mgr.getAppWidgetIds(new ComponentName(ctx, CambioWidgetUsd.class));
    if (b != null && b.length > 0) updateSingle(ctx, mgr, b, "USD", R.color.usd);
    int[] c = mgr.getAppWidgetIds(new ComponentName(ctx, CambioWidgetEur.class));
    if (c != null && c.length > 0) updateSingle(ctx, mgr, c, "EUR", R.color.eur);
  }

  static void updateCombined(Context ctx, AppWidgetManager mgr, int[] ids) {
    if (ids == null || ids.length == 0) return;
    Db db = Db.get(ctx);
    CurData usd = load(db, "USD");
    CurData eur = load(db, "EUR");
    boolean primaryBcc = "bcc".equals(Prefs.primary(ctx));
    boolean ok = "ok".equals(db.getMeta("last_status"));
    String today = TimeUtil.todayStr();
    boolean warn = !ok
        || usd.etDate == null || usd.bccDate == null
        || eur.etDate == null || eur.bccDate == null
        || !today.equals(usd.etDate) || !today.equals(usd.bccDate)
        || !today.equals(eur.etDate) || !today.equals(eur.bccDate);
    long attempt = parseLong(db.getMeta("last_attempt"), 0L);
    String lang = Prefs.lang(ctx);
    String primLabel = primaryBcc ? "BCC Seg. III" : "El Toque";
    String footerLabel = updatedLabelText(attempt, lang);
    String footerTime = updatedTimeText(attempt, warn);

    Double uVal = primaryBcc ? usd.bccVal : usd.etVal;
    Double uChg = primaryBcc ? usd.bccChange : usd.etChange;
    String uDate = primaryBcc ? usd.bccDate : usd.etDate;
    Double eVal = primaryBcc ? eur.bccVal : eur.etVal;
    Double eChg = primaryBcc ? eur.bccChange : eur.etChange;
    String eDate = primaryBcc ? eur.bccDate : eur.etDate;

    for (int id : ids) {
      RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_combined);
      v.setTextViewText(R.id.wUsdSrc, primLabel);
      v.setTextViewText(R.id.wEurSrc, primLabel);
      v.setTextViewText(R.id.wUsdVal, fmt(uVal));
      v.setTextViewText(R.id.wEurVal, fmt(eVal));
      v.setTextViewText(R.id.wUsdUnit, "CUP");
      v.setTextViewText(R.id.wEurUnit, "CUP");
      v.setTextViewText(R.id.wUsdDate, dateText(uDate, lang));
      v.setTextViewText(R.id.wEurDate, dateText(eDate, lang));
      v.setTextViewText(R.id.wUsdChg, chgText(uChg));
      v.setTextViewText(R.id.wEurChg, chgText(eChg));
      v.setTextColor(R.id.wUsdChg, chgColor(ctx, uChg));
      v.setTextColor(R.id.wEurChg, chgColor(ctx, eChg));
      v.setTextViewText(R.id.wUsdMeta, secondText(usd, primaryBcc, lang));
      v.setTextViewText(R.id.wEurMeta, secondText(eur, primaryBcc, lang));
      v.setTextViewText(R.id.wFooterDate, footerLabel);
      v.setTextViewText(R.id.wFooterTime, footerTime);
      int footerColor = warn ? ctx.getColor(R.color.warn) : ctx.getColor(R.color.text_secondary);
      v.setTextColor(R.id.wFooterDate, footerColor);
      v.setTextColor(R.id.wFooterTime, footerColor);
      v.setOnClickPendingIntent(R.id.wRoot, openApp(ctx));
      mgr.updateAppWidget(id, v);
    }
  }

  static void updateSingle(Context ctx, AppWidgetManager mgr, int[] ids, String cur, int colorRes) {
    if (ids == null || ids.length == 0) return;
    Db db = Db.get(ctx);
    CurData c = load(db, cur);
    boolean primaryBcc = "bcc".equals(Prefs.primary(ctx));
    boolean ok = "ok".equals(db.getMeta("last_status"));
    String today = TimeUtil.todayStr();
    boolean warn = !ok
        || c.etDate == null || c.bccDate == null
        || !today.equals(c.etDate) || !today.equals(c.bccDate);
    long attempt = parseLong(db.getMeta("last_attempt"), 0L);
    String lang = Prefs.lang(ctx);
    String srcLabel = primaryBcc ? "BCC Seg. III" : "El Toque";
    Double val = primaryBcc ? c.bccVal : c.etVal;
    Double chg = primaryBcc ? c.bccChange : c.etChange;
    String date = primaryBcc ? c.bccDate : c.etDate;
    String footerLabel = updatedLabelText(attempt, lang);
    String footerTime = updatedTimeText(attempt, warn);

    for (int id : ids) {
      RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_single);
      v.setTextViewText(R.id.wSingleCur, cur);
      v.setTextColor(R.id.wSingleCur, ctx.getColor(colorRes));
      v.setTextViewText(R.id.wSingleSrc, srcLabel);
      v.setTextViewText(R.id.wSingleVal, fmt(val));
      v.setTextViewText(R.id.wSingleUnit, "CUP");
      v.setTextViewText(R.id.wSingleDate, singleDateText(date, lang));
      v.setTextViewText(R.id.wSingleChg, chgText(chg));
      v.setTextColor(R.id.wSingleChg, chgColor(ctx, chg));
      v.setTextViewText(R.id.wSingleSecond, secondText(c, primaryBcc, lang));
      v.setTextViewText(R.id.wSingleFooterDate, footerLabel);
      v.setTextViewText(R.id.wSingleFooterTime, footerTime);
      int footerColor = warn ? ctx.getColor(R.color.warn) : ctx.getColor(R.color.text_secondary);
      v.setTextColor(R.id.wSingleFooterDate, footerColor);
      v.setTextColor(R.id.wSingleFooterTime, footerColor);
      v.setOnClickPendingIntent(R.id.wSingleRoot, openApp(ctx));
      mgr.updateAppWidget(id, v);
    }
  }

  private static long parseLong(String s, long def) {
    if (s == null || s.isEmpty()) return def;
    try { return Long.parseLong(s); } catch (Exception e) { return def; }
  }
}
