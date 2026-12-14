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
  private static final DateTimeFormatter DDMMHHMM = DateTimeFormatter.ofPattern("d MMM HH:mm", new Locale("es", "CU"));
  private static final String[] MONTHS = {"ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"};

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

  /** Hora local del teléfono (para mostrar «actualizado»); las fechas de datos siguen en hora de La Habana. */
  static String hhmm(long epochMillis) {
    return Instant.ofEpochMilli(epochMillis).atZone(ZoneId.systemDefault()).format(HHMM);
  }

  static String hhmmNow() {
    return ZonedDateTime.now(ZoneId.systemDefault()).format(HHMM);
  }

  static String shortTime(long epochMillis, String ignoredTodayStr) {
    ZonedDateTime z = Instant.ofEpochMilli(epochMillis).atZone(ZoneId.systemDefault());
    if (z.toLocalDate().equals(LocalDate.now())) return z.format(HHMM);
    return shortDate(z.toLocalDate().toString()) + " " + z.format(HHMM);
  }

  /** "2026-12-14" -> "14 dic" (o "14 dic 2025" si es de otro año que hoy). */
  static String shortDate(String iso) {
    if (iso == null || iso.length() < 10) return "—";
    try {
      int y = Integer.parseInt(iso.substring(0, 4));
      int m = Integer.parseInt(iso.substring(5, 7));
      int d = Integer.parseInt(iso.substring(8, 10));
      String s = d + " " + MONTHS[Math.max(0, Math.min(11, m - 1))];
      if (y != today().getYear()) s += " " + y;
      return s;
    } catch (Exception e) {
      return iso;
    }
  }

  static String shortDateLong(String iso) {
    if (iso == null || iso.length() < 10) return "—";
    try {
      int y = Integer.parseInt(iso.substring(0, 4));
      int m = Integer.parseInt(iso.substring(5, 7));
      int d = Integer.parseInt(iso.substring(8, 10));
      return d + " " + MONTHS[Math.max(0, Math.min(11, m - 1))] + " " + y;
    } catch (Exception e) {
      return iso;
    }
  }
}
