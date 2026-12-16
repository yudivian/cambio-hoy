package cu.cambiohoy.app;

import android.content.Context;
import android.database.sqlite.SQLiteDatabase;
import android.util.Log;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;

/**
 * Sincronización con fuentes reales, sin sustituciones ni valores derivados:
 * - BCC: API pública histórica (se guarda todo lo que publica, incluidos los tres segmentos).
 * - El Toque: únicamente el TRMI publicado en su página oficial (JSON-LD del día).
 *   No se usa la API del gráfico ni ninguna estimación: los días sin página capturada quedan vacíos.
 */
final class SyncEngine {
  private SyncEngine() {}

  static final Object LOCK = new Object();
  static final String TAG = "CambioHoy";

  static final String PAGE_URL = "https://eltoque.com/tasas-de-cambio-cuba";
  static final String BCC_URL = "https://api.bc.gob.cu/v1/tasas-de-cambio/historico";
  static final String[] CURS = {"USD", "EUR"};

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

  private static List<String> concat(List<String> a, List<String> b) {
    List<String> out = new ArrayList<>(a);
    out.addAll(b);
    return out;
  }

  static Result sync(Context ctx) {
    synchronized (LOCK) {
      Db db = Db.get(ctx);
      SQLiteDatabase w = db.getWritableDatabase();
      long now = System.currentTimeMillis();
      String todayStr = TimeUtil.todayStr();
      db.setMeta("last_attempt", String.valueOf(now));

      // Regla de integridad: El Toque solo admite valores reales publicados por la fuente:
      // 'page' (capturado de la página oficial) o 'archive' (serie real publicada importada).
      // Cualquier fila de versiones anteriores con otro origen (gráfico) se elimina.
      w.delete("et", "src IS NULL OR (src != 'page' AND src != 'archive')", null);

      List<String> bccErrors = new ArrayList<>();
      List<String> pageErrors = new ArrayList<>();

      // ── 1) BCC: histórico completo por moneda (fuente real, API pública) ──
      for (String cur : CURS) {
        try {
          String url = BCC_URL + "?fechaInicio=2025-01-01&fechaFin=" + todayStr + "&codigoMoneda=" + cur;
          String body = Http.get(url, Http.UA_APP, "application/json", null, 8000, 15000);
          List<Db.Bcc> rows = Sources.parseBcc(body, cur);
          if (rows.isEmpty()) throw new IOException("respuesta sin tasas");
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
          if (stored == 0) throw new IOException("sin fechas válidas");
          Log.i(TAG, "BCC " + cur + ": " + stored + " filas");
        } catch (Exception e) {
          Log.w(TAG, "BCC " + cur + " error: " + msg(e));
          bccErrors.add("BCC " + cur + ": " + msg(e));
        }
      }
      boolean bccOk = bccErrors.isEmpty();

      // ── 2) El Toque: solo el valor publicado en la página oficial (JSON-LD) ──
      boolean pageOk = false;
      try {
        String html = Http.get(PAGE_URL, Http.UA_BROWSER,
            "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "es-CU,es;q=0.9,en;q=0.5", 8000, 15000);
        Sources.Page p = Sources.parseElToquePage(html);
        if (p.usd <= 0 || p.eur <= 0) throw new IOException("valores inválidos");
        if (p.date.compareTo(todayStr) > 0) throw new IOException("fecha futura en la página");
        db.upsertEtPage(p.date, "USD", p.usd);
        db.upsertEtPage(p.date, "EUR", p.eur);
        pageOk = true;
        Log.i(TAG, "El Toque página: " + p.date + " USD=" + p.usd + " EUR=" + p.eur + " dateModified=" + p.dateModified);
      } catch (Exception e) {
        Log.w(TAG, "El Toque página error: " + msg(e));
        pageErrors.add("El Toque (página): " + msg(e));
      }

      // ── 3) Estado: "ok" solo si ambas fuentes reales respondieron ──
      boolean anyOk = bccOk || pageOk;
      String status;
      if (bccOk && pageOk) status = "ok";
      else if (anyOk) status = "partial";
      else status = "error";

      String bccError = join(bccErrors);
      String etError = join(pageErrors);
      String allError = join(concat(bccErrors, pageErrors));

      if (bccOk) db.setMeta("bcc_last_success", String.valueOf(now));
      if (pageOk) db.setMeta("et_last_success", String.valueOf(now));
      db.setMeta("bcc_error", bccError);
      db.setMeta("et_error", etError);
      db.setMeta("et_warning", "");
      db.setMeta("last_error", allError);

      String maxEt = db.maxEtDate();
      String maxBcc = db.maxBccDate();
      if (maxEt != null) db.setMeta("et_last_date", maxEt);
      if (maxBcc != null) db.setMeta("bcc_last_date", maxBcc);

      if ("ok".equals(status)) db.setMeta("last_success", String.valueOf(now));
      db.setMeta("last_status", status);
      Log.i(TAG, "sync status=" + status + " et=" + maxEt + " bcc=" + maxBcc + (allError.isEmpty() ? "" : " error=" + allError));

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
    // Falta el dato de hoy en alguna fuente: reintentar si pasó un rato desde el último intento.
    return System.currentTimeMillis() - t > 3L * 3600_000L;
  }
}
