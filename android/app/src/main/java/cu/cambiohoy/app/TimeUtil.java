package cu.cambiohoy.app;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

/** Fechas y horas: los datos diarios se etiquetan siempre en hora de La Habana. */
final class TimeUtil {
  static final ZoneId HAVANA = ZoneId.of("America/Havana");
  private static final DateTimeFormatter HHMM = DateTimeFormatter.ofPattern("HH:mm", Locale.US);
  private static final String[] MONTHS_ES = {"ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"};
  private static final String[] MONTHS_EN = {"Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"};

  private TimeUtil() {}

  static LocalDate today() {
    return LocalDate.now(HAVANA);
  }

  static String todayStr() {
    return today().toString();
  }

  static String dateOf(long epochMillis) {
    return Instant.ofEpochMilli(epochMillis).atZone(HAVANA).toLocalDate().toString();
  }

  /** Fecha local del teléfono (YYYY-MM-DD) para la hora de actualización. */
  static String deviceDateOf(long epochMillis) {
    return Instant.ofEpochMilli(epochMillis).atZone(ZoneId.systemDefault()).toLocalDate().toString();
  }

  /** Hora local del teléfono (para mostrar «actualizado»); las fechas de datos siguen en hora de La Habana. */
  static String hhmm(long epochMillis) {
    return Instant.ofEpochMilli(epochMillis).atZone(ZoneId.systemDefault()).format(HHMM);
  }

  static String hhmmNow() {
    return ZonedDateTime.now(ZoneId.systemDefault()).format(HHMM);
  }

  static String shortTime(long epochMillis, String lang) {
    ZonedDateTime z = Instant.ofEpochMilli(epochMillis).atZone(ZoneId.systemDefault());
    if (z.toLocalDate().equals(LocalDate.now())) return z.format(HHMM);
    return shortDate(z.toLocalDate().toString(), lang) + " " + z.format(HHMM);
  }

  static String shortDate(String iso) {
    return shortDate(iso, "es");
  }

  /** "2026-12-14" -> "14 dic" / "Dec 14" (con año si no es el año actual). */
  static String shortDate(String iso, String lang) {
    if (iso == null || iso.length() < 10) return "—";
    try {
      int y = Integer.parseInt(iso.substring(0, 4));
      int m = Math.max(1, Math.min(12, Integer.parseInt(iso.substring(5, 7))));
      int d = Integer.parseInt(iso.substring(8, 10));
      boolean en = "en".equals(lang);
      String mn = en ? MONTHS_EN[m - 1] : MONTHS_ES[m - 1];
      String s = en ? (mn + " " + d) : (d + " " + mn);
      if (y != today().getYear()) s += " " + y;
      return s;
    } catch (Exception e) {
      return iso;
    }
  }

  static String shortDateLong(String iso) {
    return shortDate(iso, "es");
  }
}
