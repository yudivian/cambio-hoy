package cu.cambiohoy.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.res.Configuration;

import java.util.Locale;

/** Preferencias locales: referencia principal, tema e idioma. */
final class Prefs {
  private Prefs() {}

  private static final String FILE = "cambiohoy_prefs";
  private static final String KEY_PRIMARY = "primary_source";
  private static final String KEY_THEME = "theme_mode";
  private static final String KEY_LANG = "lang";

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

  /** "system", "light" o "dark". */
  static String theme(Context ctx) {
    String v = sp(ctx).getString(KEY_THEME, "system");
    if ("light".equals(v) || "dark".equals(v)) return v;
    return "system";
  }

  static void setTheme(Context ctx, String value) {
    String v = ("light".equals(value) || "dark".equals(value)) ? value : "system";
    sp(ctx).edit().putString(KEY_THEME, v).apply();
  }

  static boolean isLight(Context ctx) {
    String m = theme(ctx);
    if ("light".equals(m)) return true;
    if ("dark".equals(m)) return false;
    int night = ctx.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
    return night != Configuration.UI_MODE_NIGHT_YES;
  }

  /** "es" o "en"; si no se ha elegido, sigue el idioma del sistema (inglés si es inglés, si no español). */
  static String lang(Context ctx) {
    String v = sp(ctx).getString(KEY_LANG, "");
    if ("en".equals(v) || "es".equals(v)) return v;
    String sys = Locale.getDefault().getLanguage();
    return (sys != null && sys.toLowerCase(Locale.ROOT).startsWith("en")) ? "en" : "es";
  }

  static void setLang(Context ctx, String value) {
    sp(ctx).edit().putString(KEY_LANG, "en".equals(value) ? "en" : "es").apply();
  }
}
