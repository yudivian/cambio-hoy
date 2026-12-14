package cu.cambiohoy.app;

import android.content.Context;
import android.content.SharedPreferences;

/** Preferencias locales de la app (fuente principal elegida por la persona). */
final class Prefs {
  private Prefs() {}

  private static final String FILE = "cambiohoy_prefs";
  private static final String KEY_PRIMARY = "primary_source";

  private static SharedPreferences sp(Context ctx) {
    return ctx.getApplicationContext().getSharedPreferences(FILE, Context.MODE_PRIVATE);
  }

  /** "et" (El Toque) o "bcc" (Banco Central, Segmento III). */
  static String primary(Context ctx) {
    String v = sp(ctx).getString(KEY_PRIMARY, "");
    return "bcc".equals(v) ? "bcc" : "et";
  }

  static boolean isChosen(Context ctx) {
    return !sp(ctx).getString(KEY_PRIMARY, "").isEmpty();
  }

  static void setPrimary(Context ctx, String value) {
    sp(ctx).edit().putString(KEY_PRIMARY, "bcc".equals(value) ? "bcc" : "et").apply();
  }
}
