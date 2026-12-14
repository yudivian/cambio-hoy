package cu.cambiohoy.app;

import android.content.Context;
import android.content.pm.PackageInfo;

import org.json.JSONArray;
import org.json.JSONObject;

import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;

/** Construye el JSON que consume la interfaz web (servido en /api/data). */
final class DataJson {
  private DataJson() {}

  private static Object numOrNull(String s) {
    if (s == null || s.isEmpty()) return JSONObject.NULL;
    try { return Long.parseLong(s); } catch (Exception e) { return JSONObject.NULL; }
  }

  private static Object strOrNull(String s) {
    return (s == null || s.isEmpty()) ? JSONObject.NULL : s;
  }

  private static String strOrDefault(String s, String def) {
    return (s == null || s.isEmpty()) ? def : s;
  }

  static String build(Context ctx) {
    JSONObject root = new JSONObject();
    try {
      Db db = Db.get(ctx);
      root.put("version", 1);
      root.put("generatedAt", System.currentTimeMillis());
      root.put("todayHavana", TimeUtil.todayStr());
      root.put("nowHavana", ZonedDateTime.now(TimeUtil.HAVANA)
          .format(DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss")));

      JSONObject sync = new JSONObject();
      sync.put("lastAttempt", numOrNull(db.getMeta("last_attempt")));
      sync.put("lastSuccess", numOrNull(db.getMeta("last_success")));
      sync.put("status", strOrDefault(db.getMeta("last_status"), "never"));
      sync.put("error", strOrNull(db.getMeta("last_error")));
      sync.put("etLastDate", strOrNull(db.maxEtDate()));
      sync.put("etLastSuccess", numOrNull(db.getMeta("et_last_success")));
      sync.put("etError", strOrNull(db.getMeta("et_error")));
      sync.put("etWarning", strOrNull(db.getMeta("et_warning")));
      sync.put("bccLastDate", strOrNull(db.maxBccDate()));
      sync.put("bccLastSuccess", numOrNull(db.getMeta("bcc_last_success")));
      sync.put("bccError", strOrNull(db.getMeta("bcc_error")));
      root.put("sync", sync);

      JSONObject etObj = new JSONObject();
      JSONObject bccObj = new JSONObject();
      for (String cur : SyncEngine.CURS) {
        JSONArray etArr = new JSONArray();
        for (Db.Et r : db.etByCur(cur)) {
          JSONObject o = new JSONObject();
          o.put("d", r.d);
          o.put("v", r.v);
          o.put("n", r.n != null ? r.n : JSONObject.NULL);
          o.put("s", r.src != null ? r.src : JSONObject.NULL);
          etArr.put(o);
        }
        etObj.put(cur, etArr);

        JSONArray bccArr = new JSONArray();
        for (Db.Bcc r : db.bccByCur(cur)) {
          JSONObject o = new JSONObject();
          o.put("d", r.d);
          o.put("of", r.oficial != null ? r.oficial : JSONObject.NULL);
          o.put("pu", r.publica != null ? r.publica : JSONObject.NULL);
          o.put("es", r.especial != null ? r.especial : JSONObject.NULL);
          bccArr.put(o);
        }
        bccObj.put(cur, bccArr);
      }
      root.put("eltoque", etObj);
      root.put("bcc", bccObj);

      JSONObject prefs = new JSONObject();
      prefs.put("primary", Prefs.primary(ctx));
      prefs.put("primaryChosen", Prefs.isChosen(ctx));
      prefs.put("theme", Prefs.theme(ctx));
      prefs.put("lang", Prefs.lang(ctx));
      root.put("prefs", prefs);

      String version = "0.1";
      try {
        PackageInfo pi = ctx.getPackageManager().getPackageInfo(ctx.getPackageName(), 0);
        if (pi.versionName != null) version = pi.versionName;
      } catch (Exception ignored) {}
      root.put("appVersion", version);
    } catch (Throwable t) {
      try { root.put("fatal", String.valueOf(t)); } catch (Exception ignored) {}
    }
    return root.toString();
  }
}
