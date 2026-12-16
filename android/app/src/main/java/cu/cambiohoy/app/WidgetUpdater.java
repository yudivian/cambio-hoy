package cu.cambiohoy.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;

import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/** Widgets verticales 2×2: solo información del cambio, con la fuente principal elegida. */
final class WidgetUpdater {
  private WidgetUpdater() {}

  static final class CurData {
    String etDate;
    Double etVal;
    Double etChange;
    Integer etN;
    String bccDate;
    Double bccVal;
    Double bccChange;
    String commonDate;
    Double gap;
    Double gapPct;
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
      c.etN = last.n;
      if (et.size() >= 2) c.etChange = last.v - et.get(et.size() - 2).v;
    }
    List<Db.Bcc> bcc = db.bccByCur(cur);
    Db.Bcc lastB = null, prevB = null;
    for (Db.Bcc r : bcc) {
      if (r.especial == null) continue;
      prevB = lastB;
      lastB = r;
      Double etV = etMap.get(r.d);
      if (etV != null) {
        c.commonDate = r.d;
        c.gap = etV - r.especial;
        c.gapPct = c.gap / r.especial * 100.0;
      }
    }
    if (lastB != null) {
      c.bccDate = lastB.d;
      c.bccVal = lastB.especial;
      if (prevB != null) c.bccChange = lastB.especial - prevB.especial;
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

  /** Línea de la otra fuente en el widget combinado. */
  static String secondText(CurData c, boolean primaryBcc) {
    if (primaryBcc) return "El Toque " + fmt(c.etVal);
    return "BCC " + fmt(c.bccVal);
  }

  /** Línea de la brecha en el widget combinado. */
  static String gapText(CurData c, boolean en) {
    String label = en ? "Gap " : "Brecha ";
    if (c.gap == null) return label + "—";
    return label + fmt(c.gap) + " CUP (" + fmt1(c.gapPct) + " %)";
  }

  private static String maxDate(String... dates) {
    String max = null;
    for (String d : dates) {
      if (d != null && (max == null || d.compareTo(max) > 0)) max = d;
    }
    return max;
  }

  private static long parseLong(String s, long def) {
    if (s == null || s.isEmpty()) return def;
    try { return Long.parseLong(s); } catch (Exception e) { return def; }
  }

  private static PendingIntent openApp(Context ctx) {
    Intent i = new Intent(ctx, MainActivity.class);
    i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT
        | Intent.FLAG_ACTIVITY_SINGLE_TOP);
    return PendingIntent.getActivity(ctx, 2001, i,
        PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
  }

  /** Pie en dos partes: fecha legible del dato («Datos del 14 dic») y hora de actualización. */
  static final class Footer {
    String date;
    String time;
  }

  private static Footer footerParts(String latest, long attempt, boolean ok, String lang) {
    boolean en = "en".equals(lang);
    Footer f = new Footer();
    if (latest == null && attempt <= 0) {
      f.date = en ? "Tap to update" : "Toca para actualizar";
      f.time = "";
      return f;
    }
    if (latest != null) f.date = (en ? "Data for " : "Datos del ") + TimeUtil.shortDate(latest, lang);
    else f.date = en ? "No data" : "Sin datos";
    StringBuilder t = new StringBuilder();
    if (attempt > 0) t.append("· ").append(TimeUtil.shortTime(attempt, lang));
    if (!ok && attempt > 0) t.append(" ⚠");
    f.time = t.toString();
    return f;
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
    String status = db.getMeta("last_status");
    boolean ok = "ok".equals(status);
    long attempt = parseLong(db.getMeta("last_attempt"), 0L);
    String lang = Prefs.lang(ctx);
    boolean en = "en".equals(lang);
    // La fecha del pie corresponde a la FUENTE PRINCIPAL (el valor grande del widget), no a la más reciente de cualquier fuente.
    String latest = primaryBcc ? maxDate(usd.bccDate, eur.bccDate) : maxDate(usd.etDate, eur.etDate);
    Footer ft = footerParts(latest, attempt, ok, lang);
    String primLabel = primaryBcc ? "BCC Seg. III" : "El Toque";

    Double uVal = primaryBcc ? usd.bccVal : usd.etVal;
    Double uChg = primaryBcc ? usd.bccChange : usd.etChange;
    Double eVal = primaryBcc ? eur.bccVal : eur.etVal;
    Double eChg = primaryBcc ? eur.bccChange : eur.etChange;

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
      v.setTextViewText(R.id.wUsdMeta, secondText(usd, primaryBcc));
      v.setTextViewText(R.id.wUsdGap, gapText(usd, en));
      v.setTextViewText(R.id.wEurMeta, secondText(eur, primaryBcc));
      v.setTextViewText(R.id.wEurGap, gapText(eur, en));
      v.setTextViewText(R.id.wFooterDate, ft.date);
      v.setTextColor(R.id.wFooterDate, ok ? ctx.getColor(R.color.date_text) : ctx.getColor(R.color.warn));
      v.setTextViewText(R.id.wFooterTime, ft.time);
      v.setTextColor(R.id.wFooterTime, ok ? ctx.getColor(R.color.text_secondary) : ctx.getColor(R.color.warn));
      v.setOnClickPendingIntent(R.id.wRoot, openApp(ctx));
      mgr.updateAppWidget(id, v);
    }
  }

  static void updateSingle(Context ctx, AppWidgetManager mgr, int[] ids, String cur, int colorRes) {
    if (ids == null || ids.length == 0) return;
    Db db = Db.get(ctx);
    CurData c = load(db, cur);
    boolean primaryBcc = "bcc".equals(Prefs.primary(ctx));
    String status = db.getMeta("last_status");
    boolean ok = "ok".equals(status);
    long attempt = parseLong(db.getMeta("last_attempt"), 0L);
    String lang = Prefs.lang(ctx);
    boolean en = "en".equals(lang);
    String latest = primaryBcc ? c.bccDate : c.etDate;
    Footer ft = footerParts(latest, attempt, ok, lang);
    String srcLabel = primaryBcc ? "BCC Seg. III" : "El Toque";
    Double val = primaryBcc ? c.bccVal : c.etVal;
    Double chg = primaryBcc ? c.bccChange : c.etChange;
    String secondLine = primaryBcc ? ("El Toque: " + fmt(c.etVal)) : ("BCC Seg. III: " + fmt(c.bccVal));
    String gapLine = c.gap != null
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
      v.setTextColor(R.id.wSingleFooterDate, ok ? ctx.getColor(R.color.date_text) : ctx.getColor(R.color.warn));
      v.setTextViewText(R.id.wSingleFooterTime, ft.time);
      v.setTextColor(R.id.wSingleFooterTime, ok ? ctx.getColor(R.color.text_secondary) : ctx.getColor(R.color.warn));
      v.setOnClickPendingIntent(R.id.wSingleRoot, openApp(ctx));
      mgr.updateAppWidget(id, v);
    }
  }
}
