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
 * Widgets verticales 2×2. Todos los valores que se muestran (fuente principal, fuente secundaria y brecha)
 * corresponden a la MISMA fecha real: la última fecha con dato publicado por ambas fuentes.
 * El pie indica esa fecha y la hora del último intento de actualización.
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
    if (c.commonDate != null) {
      Double prevEt = null;
      for (Db.Et r : et) {
        if (r.d.compareTo(c.commonDate) < 0) prevEt = r.v; else break;
      }
      c.changeEtCommon = prevEt != null ? c.commonEt - prevEt : null;
      Double prevB = null;
      for (Db.Bcc r : bcc) {
        if (r.d.compareTo(c.commonDate) < 0) prevB = r.especial; else break;
      }
      c.changeBccCommon = prevB != null ? c.commonBcc - prevB : null;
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

  /** Línea de la otra fuente (en la misma fecha común). */
  static String secondText(CurData c, boolean primaryBcc) {
    if (c.commonDate == null) return "";
    if (primaryBcc) return "El Toque " + fmt(c.commonEt);
    return "BCC " + fmt(c.commonBcc);
  }

  /** Línea de la brecha (en la misma fecha común). */
  static String gapText(CurData c, boolean en) {
    String label = en ? "Gap " : "Brecha ";
    if (c.commonDate == null || c.gap == null) return label + "—";
    return label + fmt(c.gap) + " CUP (" + fmt1(c.gapPct) + " %)";
  }

  static final class Footer {
    String date;
    String time;
  }

  private static Footer footerParts(String latest, long attempt, boolean warn, String lang) {
    boolean en = "en".equals(lang);
    Footer f = new Footer();
    if (latest == null && attempt <= 0) {
      f.date = en ? "Tap to update" : "Toca para actualizar";
      f.time = "";
      return f;
    }
    if (latest != null) f.date = (en ? "Data for " : "Datos del ") + TimeUtil.shortDate(latest, lang);
    else f.date = en ? "No common date" : "Sin fecha común";
    StringBuilder t = new StringBuilder();
    if (attempt > 0) t.append("· ").append(en ? "Upd. " : "Act. ").append(TimeUtil.shortTime(attempt, lang));
    if (warn && attempt > 0) t.append(" ⚠");
    f.time = t.toString();
    return f;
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
    String today = TimeUtil.todayStr();
    String lang = Prefs.lang(ctx);
    boolean en = "en".equals(lang);

    // Fecha común única para todo el widget (la más antigua de las dos monedas si difirieran).
    String overall = null;
    if (usd.commonDate != null && eur.commonDate != null) overall = usd.commonDate.compareTo(eur.commonDate) <= 0 ? usd.commonDate : eur.commonDate;
    else if (usd.commonDate != null) overall = usd.commonDate;
    else overall = eur.commonDate;

    boolean warn = !ok || overall == null || !today.equals(overall);
    Footer ft = footerParts(overall, attempt, warn, lang);
    String primLabel = primaryBcc ? "BCC Seg. III" : "El Toque";

    boolean usdOk = usd.commonDate != null && usd.commonDate.equals(overall);
    boolean eurOk = eur.commonDate != null && eur.commonDate.equals(overall);
    Double uVal = usdOk ? (primaryBcc ? usd.commonBcc : usd.commonEt) : null;
    Double uChg = usdOk ? (primaryBcc ? usd.changeBccCommon : usd.changeEtCommon) : null;
    Double eVal = eurOk ? (primaryBcc ? eur.commonBcc : eur.commonEt) : null;
    Double eChg = eurOk ? (primaryBcc ? eur.changeBccCommon : eur.changeEtCommon) : null;

    for (int id : ids) {
      RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_combined);
      v.setTextViewText(R.id.wUsdSrc, primLabel);
      v.setTextViewText(R.id.wEurSrc, primLabel);
      v.setTextViewText(R.id.wUsdVal, fmt(uVal));
      v.setTextViewText(R.id.wEurVal, fmt(eVal));
      v.setTextViewText(R.id.wUsdChg, chgText(uChg));
      v.setTextViewText(R.id.wEurChg, chgText(eChg));
      v.setTextColor(R.id.wUsdChg, chgColor(ctx, uChg));
      v.setTextColor(R.id.wEurChg, chgColor(ctx, eChg));
      v.setTextViewText(R.id.wUsdMeta, usdOk ? secondText(usd, primaryBcc) : "");
      v.setTextViewText(R.id.wUsdGap, usdOk ? gapText(usd, en) : (en ? "Gap —" : "Brecha —"));
      v.setTextViewText(R.id.wEurMeta, eurOk ? secondText(eur, primaryBcc) : "");
      v.setTextViewText(R.id.wEurGap, eurOk ? gapText(eur, en) : (en ? "Gap —" : "Brecha —"));
      v.setTextViewText(R.id.wFooterDate, ft.date);
      v.setTextColor(R.id.wFooterDate, warn ? ctx.getColor(R.color.warn) : ctx.getColor(R.color.date_text));
      v.setTextViewText(R.id.wFooterTime, ft.time);
      v.setTextColor(R.id.wFooterTime, warn ? ctx.getColor(R.color.warn) : ctx.getColor(R.color.text_secondary));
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
    String today = TimeUtil.todayStr();
    String lang = Prefs.lang(ctx);
    boolean en = "en".equals(lang);
    String common = c.commonDate;
    boolean has = common != null;
    boolean warn = !ok || !has || !today.equals(common);
    Footer ft = footerParts(common, attempt, warn, lang);
    String srcLabel = primaryBcc ? "BCC Seg. III" : "El Toque";
    Double val = has ? (primaryBcc ? c.commonBcc : c.commonEt) : null;
    Double chg = has ? (primaryBcc ? c.changeBccCommon : c.changeEtCommon) : null;
    String secondLine = has ? (primaryBcc ? ("El Toque: " + fmt(c.commonEt)) : ("BCC Seg. III: " + fmt(c.commonBcc))) : "";
    String gapLine = has && c.gap != null
        ? ((en ? "Gap: " : "Brecha: ") + fmt(c.gap) + " CUP (" + fmt1(c.gapPct) + " %)")
        : ((en ? "Gap: —" : "Brecha: —"));

    for (int id : ids) {
      RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_single);
      v.setTextViewText(R.id.wSingleCur, cur);
      v.setTextColor(R.id.wSingleCur, ctx.getColor(colorRes));
      v.setTextViewText(R.id.wSingleSrc, srcLabel);
      v.setTextViewText(R.id.wSingleVal, fmt(val));
      v.setTextViewText(R.id.wSingleChg, chgText(chg));
      v.setTextColor(R.id.wSingleChg, chgColor(ctx, chg));
      v.setTextViewText(R.id.wSingleSecond, secondLine);
      v.setTextViewText(R.id.wSingleGap, gapLine);
      v.setTextViewText(R.id.wSingleFooterDate, ft.date);
      v.setTextColor(R.id.wSingleFooterDate, warn ? ctx.getColor(R.color.warn) : ctx.getColor(R.color.date_text));
      v.setTextViewText(R.id.wSingleFooterTime, ft.time);
      v.setTextColor(R.id.wSingleFooterTime, warn ? ctx.getColor(R.color.warn) : ctx.getColor(R.color.text_secondary));
      v.setOnClickPendingIntent(R.id.wSingleRoot, openApp(ctx));
      mgr.updateAppWidget(id, v);
    }
  }

  private static long parseLong(String s, long def) {
    if (s == null || s.isEmpty()) return def;
    try { return Long.parseLong(s); } catch (Exception e) { return def; }
  }
}
