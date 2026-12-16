package cu.cambiohoy.app;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.IOException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Parsers puros de las respuestas de El Toque y del BCC. */
final class Sources {
  private Sources() {}

  static final class Page {
    double usd;
    double eur;
    String date;          // fecha de publicación en hora de La Habana (YYYY-MM-DD)
    String dateModified;  // sello original
  }

  static final class EtPoint {
    String d;
    double v;
    Integer n;
  }

  private static final Pattern LD_JSON = Pattern.compile(
      "<script[^>]*type\\s*=\\s*[\"']application/ld\\+json[\"'][^>]*>(.*?)</script>",
      Pattern.CASE_INSENSITIVE | Pattern.DOTALL);
  private static final Pattern ISO_DATE = Pattern.compile("\\d{4}-\\d{2}-\\d{2}");

  private static boolean isDataset(Object type) {
    if (type == null) return false;
    if (type instanceof JSONArray) {
      JSONArray a = (JSONArray) type;
      for (int i = 0; i < a.length(); i++) {
        if ("Dataset".equals(a.optString(i))) return true;
      }
      return false;
    }
    return "Dataset".equals(String.valueOf(type));
  }

  private static Instant parseInstant(String s) throws Exception {
    try {
      return Instant.parse(s);
    } catch (Exception ignored) {
      return OffsetDateTime.parse(s).toInstant();
    }
  }

  /**
   * Extrae el JSON-LD schema.org/Dataset de la página principal de El Toque:
   * variableMeasured (USD/CUP y EUR/CUP) y dateModified.
   */
  static Page parseElToquePage(String html) throws Exception {
    if (html == null) throw new IOException("Respuesta vacía de El Toque");
    Matcher m = LD_JSON.matcher(html);
    while (m.find()) {
      String raw = m.group(1).trim();
      if (raw.isEmpty() || raw.charAt(0) != '{') continue;
      JSONObject obj;
      try {
        obj = new JSONObject(raw);
      } catch (Exception e) {
        continue;
      }
      if (!isDataset(obj.opt("@type"))) continue;
      JSONArray vars = obj.optJSONArray("variableMeasured");
      if (vars == null) continue;
      Double usd = null, eur = null;
      for (int i = 0; i < vars.length(); i++) {
        JSONObject v = vars.optJSONObject(i);
        if (v == null || v.isNull("value")) continue;
        String name = v.optString("name", "").trim().toUpperCase(Locale.ROOT);
        double val = v.optDouble("value", Double.NaN);
        if (Double.isNaN(val)) continue;
        if ("USD/CUP".equals(name)) usd = val;
        else if ("EUR/CUP".equals(name)) eur = val;
      }
      if (usd == null || eur == null) continue;
      if (obj.isNull("dateModified")) continue;
      String dm = obj.optString("dateModified", "");
      if (dm.isEmpty()) continue;
      Instant inst = parseInstant(dm);
      String date = inst.atZone(TimeUtil.HAVANA).toLocalDate().toString();
      Page p = new Page();
      p.usd = usd;
      p.eur = eur;
      p.date = date;
      p.dateModified = dm;
      return p;
    }
    throw new IOException("No se encontró el Dataset de tasas en la página de El Toque");
  }

  private static Double num(JSONObject o, String k) {
    if (!o.has(k) || o.isNull(k)) return null;
    double v = o.optDouble(k, Double.NaN);
    return Double.isNaN(v) ? null : v;
  }

  /** Histórico del BCC: [{fecha, tasaOficial, tasaPublica, tasaEspecial}, ...]. */
  static List<Db.Bcc> parseBcc(String json, String cur) throws Exception {
    List<Db.Bcc> out = new ArrayList<>();
    JSONArray arr = new JSONArray(json);
    for (int i = 0; i < arr.length(); i++) {
      JSONObject o = arr.optJSONObject(i);
      if (o == null) continue;
      String fecha = o.optString("fecha", "");
      if (!ISO_DATE.matcher(fecha).matches()) continue;
      Db.Bcc r = new Db.Bcc();
      r.d = fecha;
      r.cur = cur;
      r.oficial = num(o, "tasaOficial");
      r.publica = num(o, "tasaPublica");
      r.especial = num(o, "tasaEspecial");
      if (r.oficial == null && r.publica == null && r.especial == null) continue;
      out.add(r);
    }
    return out;
  }

  /**
   * Serie histórica oficial TRMI de El Toque (API histórica del gráfico, v1):
   * [{_id: "YYYY-MM-DD", cur: "USD"|"ECU", median: número, count_values: n, trmi: "true"}, ...].
   * Sus valores coinciden con el TRMI publicado en la página oficial.
   */
  static List<EtPoint> parseTrmiHistory(String json, String cur) throws Exception {
    List<EtPoint> out = new ArrayList<>();
    JSONArray arr = new JSONArray(json);
    for (int i = 0; i < arr.length(); i++) {
      JSONObject o = arr.optJSONObject(i);
      if (o == null) continue;
      String fecha = o.optString("_id", "");
      if (!ISO_DATE.matcher(fecha).matches()) continue;
      if (o.isNull("median")) continue;
      double v = o.optDouble("median", Double.NaN);
      if (Double.isNaN(v) || v <= 0) continue;
      EtPoint p = new EtPoint();
      p.d = fecha;
      p.v = v;
      p.n = null;
      if (!o.isNull("count_values")) {
        int n = o.optInt("count_values", -1);
        if (n >= 0) p.n = n;
      }
      out.add(p);
    }
    Collections.sort(out, new Comparator<EtPoint>() {
      @Override public int compare(EtPoint a, EtPoint b) { return a.d.compareTo(b.d); }
    });
    return out;
  }
}
