package cu.cambiohoy.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Widgets verticales 2×2. Cada valor muestra su propia fuente y su propia fecha:
 * - valor grande: última observación real de la fuente principal + su fecha;
 * - línea secundaria: última observación real de la otra fuente + su fecha;
 * - brecha: calculada en la última fecha común + esa fecha;
 * - pie: «Actualizado {fecha} · {hora}» (último intento), con ⚠ si la sincronización no quedó ok.
 */
final class WidgetUpdater {
  private WidgetUpdater() {}

  static final class CurData {
    String etDate, bccDate, commonDate;
    Double etVal, etChange, bccVal, bccChange;
    Double commonEt, commonBcc, gap, gapPct;
    Double changeEtCommon, changeBccCommon;
  }

  static CurData load(Db db, String cur) {
    CurData c = new CurData();
    List<Db.Et> et = db.etByCur(cur);
    Map<String, Double> etMap = new HashMap<>();
    for (Db.Et r : et) etMap.put(r.d, r.v);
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
    for (Db.Bcc r : bcc) {
      Double etV = etMap.get(r.d);
      if (etV != null) {
        c.commonDate = r.d;
        c.commonEt = etV;
        c.commonBcc = r.especial;
        c.gap = etV - r.especial;
        c.gapPct = c.gap / r.especial * 100.0;
      }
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

  static String fmt1(Double v) {
    if (v == null) return "—";
    double x = v.doubleValue();
    boolean neg = x < -1e-12;
    x = Math.abs(x);
    return (neg ? "−" : "") + String.format(Locale.US, "%.1f", x).replace('.', ',');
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

  /** "CUP · 16 dic" (o solo "CUP" si no hay fecha). */
  private static String dateLabel(String date, String lang) {
    if (date == null) return "CUP";
    return "CUP · " + TimeUtil.shortDate(date, lang);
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

  /** Brecha con la fecha común en que se calcula. */
  static String gapText(CurData c, boolean en, String lang) {
    String label = en ? "Gap " : "Brecha ";
    if (c.commonDate == null || c.gap == null) return label + "—";
    return label + fmt(c.gap) + " (" + fmt1(c.gapPct) + " %) · " + TimeUtil.shortDate(c.commonDate, lang);
  }

  /** Pie (fecha): día del último intento de actualización (no es la fecha de los valores). */
  private static String updatedDateText(long attempt, String lang) {
    boolean en = "en".equals(lang);
    if (attempt <= 0) return en ? "Tap to update" : "Toca para actualizar";
    return (en ? "Updated " : "Actualizado ") + TimeUtil.shortDate(TimeUtil.deviceDateOf(attempt), lang);
  }

  /** Pie (hora): hora del último intento, con ⚠ si la sincronización no quedó ok. */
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
    long attempt = parseLong(db.getMeta("last_attempt"), 0L);
    String lang = Prefs.lang(ctx);
    boolean en = "en".equals(lang);
    String primLabel = primaryBcc ? "BCC Seg. III" : "El Toque";
    String footerDate = updatedDateText(attempt, lang);
    String footerTime = updatedTimeText(attempt, !ok);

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
      v.setTextViewText(R.id.wUsdDate, dateLabel(uDate, lang));
      v.setTextViewText(R.id.wEurDate, dateLabel(eDate, lang));
      v.setTextViewText(R.id.wUsdChg, chgText(uChg));
      v.setTextViewText(R.id.wEurChg, chgText(eChg));
      v.setTextColor(R.id.wUsdChg, chgColor(ctx, uChg));
      v.setTextColor(R.id.wEurChg, chgColor(ctx, eChg));
      v.setTextViewText(R.id.wUsdMeta, secondText(usd, primaryBcc, lang));
      v.setTextViewText(R.id.wUsdGap, gapText(usd, en, lang));
      v.setTextViewText(R.id.wEurMeta, secondText(eur, primaryBcc, lang));
      v.setTextViewText(R.id.wEurGap, gapText(eur, en, lang));
      v.setTextViewText(R.id.wFooterDate, footerDate);
      v.setTextViewText(R.id.wFooterTime, footerTime);
      int footerColor = ok ? ctx.getColor(R.color.text_secondary) : ctx.getColor(R.color.warn);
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
    long attempt = parseLong(db.getMeta("last_attempt"), 0L);
    String lang = Prefs.lang(ctx);
    boolean en = "en".equals(lang);
    String srcLabel = primaryBcc ? "BCC Seg. III" : "El Toque";
    Double val = primaryBcc ? c.bccVal : c.etVal;
    Double chg = primaryBcc ? c.bccChange : c.etChange;
    String date = primaryBcc ? c.bccDate : c.etDate;
    String footerDate = updatedDateText(attempt, lang);
    String footerTime = updatedTimeText(attempt, !ok);

    for (int id : ids) {
      RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_single);
      v.setTextViewText(R.id.wSingleCur, cur);
      v.setTextColor(R.id.wSingleCur, ctx.getColor(colorRes));
      v.setTextViewText(R.id.wSingleSrc, srcLabel);
      v.setTextViewText(R.id.wSingleVal, fmt(val));
      v.setTextViewText(R.id.wSingleDate, dateLabel(date, lang));
      v.setTextViewText(R.id.wSingleChg, chgText(chg));
      v.setTextColor(R.id.wSingleChg, chgColor(ctx, chg));
      v.setTextViewText(R.id.wSingleSecond, secondText(c, primaryBcc, lang));
      v.setTextViewText(R.id.wSingleGap, gapText(c, en, lang));
      v.setTextViewText(R.id.wSingleFooterDate, footerDate);
      v.setTextViewText(R.id.wSingleFooterTime, footerTime);
      int footerColor = ok ? ctx.getColor(R.color.text_secondary) : ctx.getColor(R.color.warn);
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
