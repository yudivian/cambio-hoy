package cu.cambiohoy.app;

import android.content.Context;
import android.database.sqlite.SQLiteDatabase;
import android.util.Log;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;

/**
 * Sincronización diaria: BCC (histórico completo) + El Toque (página del día + serie del gráfico).
 * Cada corrida es idempotente y recupera los días que falten desde la última vez.
 */
final class SyncEngine {
  private SyncEngine() {}

  static final Object LOCK = new Object();
  static final String TAG = "CambioHoy";

  static final String PAGE_URL = "https://eltoque.com/tasas-de-cambio-cuba";
  static final String BCC_URL = "https://api.bc.gob.cu/v1/tasas-de-cambio/historico";
  static final String CHART_URL = "https://api.cubanomic.com/api/v2/x-rates-all-days-stats-by-currency";
  static final String[] CURS = {"USD", "EUR"};
  static final String[] CHART_CODES = {"USD", "ECU"}; // ECU es el código interno de EUR en el gráfico
  static final int CHART_MAX_DAYS = 400;

  static final class Result {
    boolean ok;
    String status = "error";
    String error = "";
    String toJson() {
      org.json.JSONObject o = new org.json.JSONObject();
      try {
        o.put("ok", ok);
        o.put("status", status);
        o.put("error", error == null ? "" : error);
      } catch (Exception ignored) {}
      return o.toString();
    }
  }

  private static String msg(Throwable e) {
    String m = e.getMessage();
    if (m == null || m.isEmpty()) m = e.getClass().getSimpleName();
    if (m.length() > 180) m = m.substring(0, 180) + "…";
    return m;
  }

  private static String join(List<String> list) {
    StringBuilder sb = new StringBuilder();
    for (String s : list) {
      if (s == null || s.isEmpty()) continue;
      if (sb.length() > 0) sb.append(" · ");
      if (sb.length() + s.length() > 600) break;
      sb.append(s);
    }
    return sb.toString();
  }

  static Result sync(Context ctx) {
    synchronized (LOCK) {
      Db db = Db.get(ctx);
      SQLiteDatabase w = db.getWritableDatabase();
      long now = System.currentTimeMillis();
      LocalDate today = TimeUtil.today();
      String todayStr = today.toString();
      db.setMeta("last_attempt", String.valueOf(now));

      List<String> bccErrors = new ArrayList<>();
      List<String> pageErrors = new ArrayList<>();
      List<String> histErrors = new ArrayList<>();

      // ── 1) BCC: histórico completo por moneda (la API devuelve toda la serie) ──
      for (String cur : CURS) {
        try {
          String url = BCC_URL + "?fechaInicio=2025-01-01&fechaFin=" + todayStr + "&codigoMoneda=" + cur;
          String body = Http.get(url, Http.UA_APP, "application/json", null, 8000, 15000);
          List<Db.Bcc> rows = Sources.parseBcc(body, cur);
          if (rows.isEmpty()) throw new java.io.IOException("respuesta sin tasas");
          int stored = 0;
          w.beginTransaction();
          try {
            for (Db.Bcc r : rows) {
              if (r.d.compareTo(todayStr) > 0) continue;
              db.upsertBcc(r);
              stored++;
            }
            w.setTransactionSuccessful();
          } finally {
            w.endTransaction();
          }
          if (stored == 0) throw new java.io.IOException("sin fechas válidas");
          Log.i(TAG, "BCC " + cur + ": " + stored + " filas");
        } catch (Exception e) {
          Log.w(TAG, "BCC " + cur + " error: " + msg(e));
          bccErrors.add("BCC " + cur + ": " + msg(e));
        }
      }
      boolean bccOk = bccErrors.isEmpty();

      // Máximo de El Toque ANTES de insertar el valor de hoy (para calcular la ventana del gráfico).
      boolean hadEt = db.countEt() > 0;
      String latestBefore = hadEt ? db.maxEtDate() : null;

      // ── 2) El Toque: valor publicado del día (JSON-LD de la página principal) ──
      String pageDate = null;
      boolean pageOk = false;
      try {
        String html = Http.get(PAGE_URL, Http.UA_BROWSER,
            "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "es-CU,es;q=0.9,en;q=0.5", 8000, 15000);
        Sources.Page p = Sources.parseElToquePage(html);
        if (p.usd <= 0 || p.eur <= 0) throw new java.io.IOException("valores inválidos");
        pageDate = p.date;
        db.upsertEtPage(p.date, "USD", p.usd);
        db.upsertEtPage(p.date, "EUR", p.eur);
        pageOk = true;
        Log.i(TAG, "El Toque página: " + p.date + " USD=" + p.usd + " EUR=" + p.eur);
      } catch (Exception e) {
        Log.w(TAG, "El Toque página error: " + msg(e));
        pageErrors.add("El Toque (página): " + msg(e));
      }

      // ── 3) El Toque: serie diaria del gráfico para rellenar días pasados ──
      int days = CHART_MAX_DAYS;
      if (hadEt && latestBefore != null && latestBefore.length() >= 10) {
        try {
          long gap = ChronoUnit.DAYS.between(LocalDate.parse(latestBefore), today);
          if (gap < 0) gap = 0;
          days = (int) Math.min(CHART_MAX_DAYS, Math.max(14, gap + 10));
        } catch (Exception ignored) {
          days = CHART_MAX_DAYS;
        }
      } else if (hadEt) {
        days = 14;
      }

      boolean[] chartTodayFilled = new boolean[CURS.length];
      for (int i = 0; i < CURS.length; i++) {
        String cur = CURS[i];
        String code = CHART_CODES[i];
        try {
          String url = CHART_URL + "?trmi=true&x_cur=CUP&cur=" + code + "&days=" + days;
          String body = Http.get(url, Http.UA_APP, "application/json", null, 8000, 15000);
          List<Sources.EtPoint> pts = Sources.parseEtHistory(body);
          if (pts.isEmpty()) throw new java.io.IOException("serie vacía");
          int stored = 0;
          w.beginTransaction();
          try {
            for (Sources.EtPoint pt : pts) {
              if (pt.d.compareTo(todayStr) > 0) continue; // fila "de mañana" del gráfico: nunca se guarda
              if (pageDate != null && pt.d.equals(pageDate)) {
                // El valor del día es el de la página; el gráfico solo aporta el conteo de anuncios.
                if (pt.n != null) db.setEtCount(pt.d, cur, pt.n);
                continue;
              }
              if (pt.d.equals(todayStr)) {
                // La página no trae el valor de hoy (falló o va un día atrás): se usa la mediana diaria del gráfico.
                db.upsertEtChart(pt.d, cur, pt.v, pt.n);
                chartTodayFilled[i] = true;
                stored++;
                continue;
              }
              db.upsertEtChart(pt.d, cur, pt.v, pt.n);
              stored++;
            }
            w.setTransactionSuccessful();
          } finally {
            w.endTransaction();
          }
          if (stored == 0 && pageDate == null) throw new java.io.IOException("sin fechas válidas");
          Log.i(TAG, "El Toque histórico " + cur + ": days=" + days + " stored=" + stored);
        } catch (Exception e) {
          Log.w(TAG, "El Toque histórico " + cur + " error: " + msg(e));
          histErrors.add("El Toque (" + cur + " histórico): " + msg(e));
        }
      }
      boolean histOk = histErrors.isEmpty();
      boolean chartFilledToday = chartTodayFilled[0] && chartTodayFilled[1];
      // El Toque se considera completo si el histórico bajó y hay valor de hoy:
      // por la página (preferido) o, si la página falla, por la mediana diaria del gráfico.
      boolean etCoreOk = histOk && (pageOk || chartFilledToday);

      // ── 4) Estado de la sincronización ──
      boolean anyOk = bccOk || pageOk || histOk;
      String status;
      if (bccOk && etCoreOk) status = "ok";
      else if (anyOk) status = "partial";
      else status = "error";

      String bccError = join(bccErrors);
      String etWarning = "";
      String etError;
      List<String> etErrorsEffective = new ArrayList<>(histErrors);
      if (!pageOk) {
        if (etCoreOk) {
          etWarning = "La página de El Toque no respondió; se usó la serie diaria del gráfico.";
        } else {
          etErrorsEffective = concat(pageErrors, histErrors);
        }
      }
      etError = join(etErrorsEffective);
      List<String> allErrors = new ArrayList<>(bccErrors);
      allErrors.addAll(etErrorsEffective);
      String allError = join(allErrors);

      if (bccOk) db.setMeta("bcc_last_success", String.valueOf(now));
      if (etCoreOk) db.setMeta("et_last_success", String.valueOf(now));
      db.setMeta("bcc_error", bccError);
      db.setMeta("et_error", etError);
      db.setMeta("et_warning", etWarning);
      db.setMeta("last_error", allError);

      String maxEt = db.maxEtDate();
      String maxBcc = db.maxBccDate();
      if (maxEt != null) db.setMeta("et_last_date", maxEt);
      if (maxBcc != null) db.setMeta("bcc_last_date", maxBcc);

      if ("ok".equals(status)) db.setMeta("last_success", String.valueOf(now));
      db.setMeta("last_status", status);
      Log.i(TAG, "sync status=" + status + " et=" + maxEt + " bcc=" + maxBcc + (allError.isEmpty() ? "" : " error=" + allError) + (etWarning.isEmpty() ? "" : " warning=" + etWarning));

      Result r = new Result();
      r.ok = "ok".equals(status);
      r.status = status;
      r.error = allError;
      try {
        WidgetUpdater.updateAll(ctx);
      } catch (Throwable ignored) {}
      return r;
    }
  }

  private static List<String> concat(List<String> a, List<String> b) {
    List<String> out = new ArrayList<>(a);
    out.addAll(b);
    return out;
  }

  private static String first(List<String> list) {
    for (String s : list) {
      if (s != null && !s.isEmpty()) return s;
    }
    return "error de red";
  }

  /** ¿Conviene sincronizar al abrir la app? */
  static boolean isStale(Context ctx) {
    Db db = Db.get(ctx);
    String today = TimeUtil.todayStr();
    String lastAttempt = db.getMeta("last_attempt");
    if (lastAttempt == null || lastAttempt.isEmpty()) return true;
    long t;
    try { t = Long.parseLong(lastAttempt); } catch (Exception e) { return true; }
    String status = db.getMeta("last_status");
    if (!"ok".equals(status)) return true;
    if (TimeUtil.dateOf(t).compareTo(today) < 0) return true;
    String et = db.maxEtDate();
    String bcc = db.maxBccDate();
    if (today.equals(et) && today.equals(bcc)) return false;
    // Aún falta el dato de hoy en alguna fuente: reintentar si pasó un rato desde el último intento.
    return System.currentTimeMillis() - t > 3L * 3600_000L;
  }
}
