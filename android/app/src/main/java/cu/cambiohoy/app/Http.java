package cu.cambiohoy.app;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/** GET HTTPS mínimo con HttpURLConnection (sin dependencias externas). */
final class Http {
  static final String UA_BROWSER =
      "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
  static final String UA_APP = "CambioHoy/0.1 (Android)";

  private Http() {}

  static String get(String url, String userAgent, String accept, String acceptLanguage,
                    int connectTimeoutMs, int readTimeoutMs) throws IOException {
    return get(url, userAgent, accept, acceptLanguage, null, connectTimeoutMs, readTimeoutMs);
  }

  static String get(String url, String userAgent, String accept, String acceptLanguage, String origin,
                    int connectTimeoutMs, int readTimeoutMs) throws IOException {
    HttpURLConnection c = null;
    try {
      c = (HttpURLConnection) new URL(url).openConnection();
      c.setRequestMethod("GET");
      c.setInstanceFollowRedirects(true);
      c.setConnectTimeout(connectTimeoutMs);
      c.setReadTimeout(readTimeoutMs);
      c.setUseCaches(false);
      if (userAgent != null) c.setRequestProperty("User-Agent", userAgent);
      if (accept != null) c.setRequestProperty("Accept", accept);
      if (acceptLanguage != null) c.setRequestProperty("Accept-Language", acceptLanguage);
      if (origin != null) c.setRequestProperty("Origin", origin);
      c.setRequestProperty("Cache-Control", "no-cache");
      int code = c.getResponseCode();
      if (code != 200) {
        throw new IOException("HTTP " + code);
      }
      try (InputStream in = c.getInputStream()) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        int total = 0;
        while ((n = in.read(buf)) > 0) {
          total += n;
          if (total > 4 * 1024 * 1024) throw new IOException("Respuesta demasiado grande");
          out.write(buf, 0, n);
        }
        return new String(out.toByteArray(), StandardCharsets.UTF_8);
      }
    } finally {
      if (c != null) c.disconnect();
    }
  }
}
