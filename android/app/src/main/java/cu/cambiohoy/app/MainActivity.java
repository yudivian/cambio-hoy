package cu.cambiohoy.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Shell de Cambio Hoy: WebView sobre un origen local fijo (https://cambiohoy.local)
 * servido por intercepción desde assets/web + /api/data desde SQLite.
 */
public class MainActivity extends Activity {
  private static final String ORIGIN_HOST = "cambiohoy.local";
  private static final String START_URL = "https://" + ORIGIN_HOST + "/index.html";

  private WebView web;
  private FrameLayout root;
  private final ExecutorService executor = Executors.newSingleThreadExecutor();
  private volatile boolean syncing = false;
  private volatile boolean pageLoaded = false;

  @Override
  protected void onCreate(Bundle savedInstanceState) {
    super.onCreate(savedInstanceState);

    boolean lightOnStart = Prefs.isLight(this);
    int bgOnStart = Color.parseColor(lightOnStart ? "#F3F6FB" : "#08111F");
    root = new FrameLayout(this);
    root.setBackgroundColor(bgOnStart);

    web = new WebView(this);
    web.setBackgroundColor(bgOnStart);
    web.setOverScrollMode(View.OVER_SCROLL_NEVER);

    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    s.setSupportZoom(false);
    s.setBuiltInZoomControls(false);
    s.setDisplayZoomControls(false);
    s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
    s.setTextZoom(100);
    s.setCacheMode(WebSettings.LOAD_NO_CACHE);
    s.setMediaPlaybackRequiresUserGesture(true);
    if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) {
      WebView.setWebContentsDebuggingEnabled(true);
    }

    web.addJavascriptInterface(new Bridge(), "CambioNative");

    web.setWebViewClient(new WebViewClient() {
      @Override
      public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        Uri u = request.getUrl();
        if (u == null) return forbidden();
        if (!ORIGIN_HOST.equals(u.getHost())) return forbidden();
        String path = u.getPath() == null ? "/" : u.getPath();
        if ("/api/data".equals(path)) return serveData();
        return serveAsset(path);
      }

      @Override
      public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
        Uri u = request.getUrl();
        if (u != null && ORIGIN_HOST.equals(u.getHost())) return false;
        openExternalUrl(MainActivity.this, u == null ? null : u.toString());
        return true;
      }

      @Override
      public void onPageFinished(WebView view, String url) {
        pageLoaded = true;
      }
    });

    root.addView(web, new FrameLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    setContentView(root);
    // El decor ya existe tras setContentView: recién ahora se puede pedir el WindowInsetsController.
    setupWindow();
    applyChrome(lightOnStart);
    root.requestApplyInsets();

    web.loadUrl(START_URL);

    SyncScheduler.ensurePeriodic(this);
    try { WidgetUpdater.updateAll(getApplicationContext()); } catch (Throwable ignored) {}
    if (SyncEngine.isStale(this)) startSync(false);
  }

  private void setupWindow() {
    if (Build.VERSION.SDK_INT >= 30) Api30.configure(getWindow(), root);
  }

  /** Ajusta fondo y barras del sistema al tema claro u oscuro de la interfaz. */
  @SuppressWarnings("deprecation")
  private void applyChrome(boolean light) {
    int bg = Color.parseColor(light ? "#F3F6FB" : "#08111F");
    if (root != null) root.setBackgroundColor(bg);
    if (web != null) web.setBackgroundColor(bg);
    android.view.Window w = getWindow();
    if (Build.VERSION.SDK_INT >= 30) {
      Api30.setLightBars(w, light);
    } else {
      w.setStatusBarColor(bg);
      w.setNavigationBarColor(bg);
      View decor = w.getDecorView();
      int flags = decor.getSystemUiVisibility();
      if (light) {
        flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
        if (Build.VERSION.SDK_INT >= 27) flags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
      } else {
        flags &= ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
        if (Build.VERSION.SDK_INT >= 27) flags &= ~View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
      }
      decor.setSystemUiVisibility(flags);
    }
  }

  /** Todo el código que solo existe desde Android 11 (API 30), aislado para equipos antiguos. */
  private static final class Api30 {
    static void configure(final android.view.Window window, final View rootView) {
      window.setDecorFitsSystemWindows(false);
      window.setStatusBarColor(Color.TRANSPARENT);
      window.setNavigationBarColor(Color.TRANSPARENT);
      rootView.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
        @Override
        public WindowInsets onApplyWindowInsets(View v, WindowInsets insets) {
          Insets bars = insets.getInsets(
              WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
          Insets ime = insets.getInsets(WindowInsets.Type.ime());
          v.setPadding(bars.left, bars.top, bars.right, Math.max(bars.bottom, ime.bottom));
          return WindowInsets.CONSUMED;
        }
      });
    }

    static void setLightBars(android.view.Window window, boolean light) {
      WindowInsetsController c = window.getDecorView().getWindowInsetsController();
      if (c != null) {
        int mask = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
            | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
        c.setSystemBarsAppearance(light ? mask : 0, mask);
      }
    }
  }

  @Override
  protected void onResume() {
    super.onResume();
    SyncScheduler.ensurePeriodic(this);
    if (SyncEngine.isStale(this)) {
      startSync(false);
    } else if (pageLoaded && web != null) {
      web.evaluateJavascript("window.__onResume && window.__onResume()", null);
    }
  }

  @Override
  protected void onDestroy() {
    executor.shutdownNow();
    if (web != null) {
      try {
        root.removeView(web);
        web.destroy();
      } catch (Throwable ignored) {}
      web = null;
    }
    super.onDestroy();
  }

  private void startSync(final boolean userInitiated) {
    if (syncing) return;
    syncing = true;
    executor.execute(new Runnable() {
      @Override public void run() {
        SyncEngine.Result r;
        try {
          r = SyncEngine.sync(getApplicationContext());
        } catch (Throwable t) {
          r = new SyncEngine.Result();
          r.ok = false;
          r.status = "error";
          String m = t.getMessage();
          r.error = (m == null || m.isEmpty()) ? t.getClass().getSimpleName() : m;
        }
        try {
          SyncScheduler.afterSync(getApplicationContext(), r);
        } catch (Throwable ignored) {}
        final String js = r.toJson();
        runOnUiThread(new Runnable() {
          @Override public void run() {
            syncing = false;
            if (web != null) {
              web.evaluateJavascript("window.__onSyncDone && window.__onSyncDone(" + js + ")", null);
            }
          }
        });
      }
    });
  }

  // ── recursos locales ───────────────────────────────────────────────────────
  private WebResourceResponse serveData() {
    String json;
    try {
      json = DataJson.build(getApplicationContext());
    } catch (Throwable t) {
      json = "{\"fatal\":\"" + String.valueOf(t).replace("\"", "'") + "\"}";
    }
    Map<String, String> h = new HashMap<>();
    h.put("Cache-Control", "no-store");
    return new WebResourceResponse("application/json", "utf-8", 200, "OK", h,
        new ByteArrayInputStream(json.getBytes(StandardCharsets.UTF_8)));
  }

  private WebResourceResponse serveAsset(String path) {
    String p = path == null ? "" : path;
    if (p.isEmpty() || "/".equals(p)) p = "/index.html";
    if (p.contains("..")) return notFound();
    String asset = "web" + p;
    try {
      InputStream in = getAssets().open(asset);
      String mime = mimeOf(asset);
      Map<String, String> h = new HashMap<>();
      h.put("Cache-Control", "no-store");
      if (mime.startsWith("text/") || mime.contains("javascript") || mime.contains("json")
          || mime.contains("svg")) {
        return new WebResourceResponse(mime, "utf-8", 200, "OK", h, in);
      }
      return new WebResourceResponse(mime, null, 200, "OK", h, in);
    } catch (IOException e) {
      return notFound();
    }
  }

  private WebResourceResponse notFound() {
    Map<String, String> h = new HashMap<>();
    h.put("Cache-Control", "no-store");
    return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", h,
        new ByteArrayInputStream("404".getBytes(StandardCharsets.UTF_8)));
  }

  private WebResourceResponse forbidden() {
    return new WebResourceResponse("text/plain", "utf-8", 403, "Forbidden", null,
        new ByteArrayInputStream("".getBytes(StandardCharsets.UTF_8)));
  }

  private static String mimeOf(String p) {
    String x = p.toLowerCase(Locale.ROOT);
    if (x.endsWith(".html")) return "text/html";
    if (x.endsWith(".js")) return "text/javascript";
    if (x.endsWith(".css")) return "text/css";
    if (x.endsWith(".json") || x.endsWith(".webmanifest")) return "application/json";
    if (x.endsWith(".svg")) return "image/svg+xml";
    if (x.endsWith(".png")) return "image/png";
    if (x.endsWith(".ico")) return "image/x-icon";
    if (x.endsWith(".woff2")) return "font/woff2";
    return "application/octet-stream";
  }

  static void openExternalUrl(Activity ctx, String url) {
    if (url == null) return;
    try {
      Uri u = Uri.parse(url);
      String scheme = u.getScheme();
      if (!"http".equalsIgnoreCase(scheme) && !"https".equalsIgnoreCase(scheme)) return;
      Intent i = new Intent(Intent.ACTION_VIEW, u);
      ctx.startActivity(i);
    } catch (Throwable ignored) {}
  }

  // ── puente JS ──────────────────────────────────────────────────────────────
  class Bridge {
    @JavascriptInterface
    public void syncNow() {
      runOnUiThread(new Runnable() {
        @Override public void run() { startSync(true); }
      });
    }

    @JavascriptInterface
    public void share(final String text, final String subject) {
      runOnUiThread(new Runnable() {
        @Override public void run() {
          try {
            Intent i = new Intent(Intent.ACTION_SEND);
            i.setType("text/plain");
            i.putExtra(Intent.EXTRA_TEXT, text == null ? "" : text);
            if (subject != null && !subject.isEmpty()) i.putExtra(Intent.EXTRA_SUBJECT, subject);
            startActivity(Intent.createChooser(i, getString(R.string.share_chooser)));
          } catch (ActivityNotFoundException e) {
            Toast.makeText(MainActivity.this, "No hay apps para compartir", Toast.LENGTH_SHORT).show();
          } catch (Throwable ignored) {}
        }
      });
    }

    @JavascriptInterface
    public void openUrl(final String url) {
      runOnUiThread(new Runnable() {
        @Override public void run() { openExternalUrl(MainActivity.this, url); }
      });
    }

    /** Guarda la fuente principal elegida ("et" o "bcc") y refresca los widgets. */
    @JavascriptInterface
    public void setPrimary(final String value) {
      Prefs.setPrimary(getApplicationContext(), value);
      runOnUiThread(new Runnable() {
        @Override public void run() {
          try {
            WidgetUpdater.updateAll(getApplicationContext());
          } catch (Throwable ignored) {}
        }
      });
    }

    /** Guarda la preferencia de tema ("system", "light" o "dark"). */
    @JavascriptInterface
    public void setTheme(final String mode) {
      Prefs.setTheme(getApplicationContext(), mode);
    }

    /** La interfaz ya resolvió el tema efectivo: actualiza fondo y barras del sistema. */
    @JavascriptInterface
    public void setResolvedTheme(final String resolved) {
      final boolean light = "light".equals(resolved);
      runOnUiThread(new Runnable() {
        @Override public void run() {
          try { applyChrome(light); } catch (Throwable ignored) {}
        }
      });
    }

    /** Guarda el idioma ("es" o "en") y actualiza los widgets. */
    @JavascriptInterface
    public void setLang(final String lang) {
      Prefs.setLang(getApplicationContext(), lang);
      runOnUiThread(new Runnable() {
        @Override public void run() {
          try {
            WidgetUpdater.updateAll(getApplicationContext());
          } catch (Throwable ignored) {}
        }
      });
    }
  }
}
