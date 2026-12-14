package cu.cambiohoy.app;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;

import java.util.ArrayList;
import java.util.List;

/** Almacén local: observaciones diarias de El Toque y BCC + estado de sincronización. */
final class Db extends SQLiteOpenHelper {
  private static final String NAME = "cambiohoy.db";
  private static final int VERSION = 1;
  private static Db instance;

  static synchronized Db get(Context ctx) {
    if (instance == null) instance = new Db(ctx.getApplicationContext());
    return instance;
  }

  private Db(Context ctx) {
    super(ctx, NAME, null, VERSION);
  }

  @Override
  public void onCreate(SQLiteDatabase db) {
    db.execSQL("CREATE TABLE et ("
        + "d TEXT NOT NULL, cur TEXT NOT NULL, v REAL NOT NULL, n INTEGER, src TEXT, "
        + "PRIMARY KEY(d, cur))");
    db.execSQL("CREATE TABLE bcc ("
        + "d TEXT NOT NULL, cur TEXT NOT NULL, oficial REAL, publica REAL, especial REAL, "
        + "PRIMARY KEY(d, cur))");
    db.execSQL("CREATE TABLE meta (k TEXT PRIMARY KEY, v TEXT)");
  }

  @Override
  public void onUpgrade(SQLiteDatabase db, int oldVersion, int newVersion) {
    // v1: sin migraciones todavía
  }

  static final class Et {
    String d;
    String cur;
    double v;
    Integer n;
    String src;
  }

  static final class Bcc {
    String d;
    String cur;
    Double oficial;
    Double publica;
    Double especial;
  }

  // ── meta ───────────────────────────────────────────────────────────────────
  void setMeta(String k, String v) {
    ContentValues cv = new ContentValues();
    cv.put("k", k);
    cv.put("v", v == null ? "" : v);
    getWritableDatabase().insertWithOnConflict("meta", null, cv, SQLiteDatabase.CONFLICT_REPLACE);
  }

  String getMeta(String k) {
    try (Cursor c = getReadableDatabase().rawQuery("SELECT v FROM meta WHERE k=?", new String[]{k})) {
      if (c.moveToFirst()) return c.getString(0);
    }
    return null;
  }

  // ── BCC ────────────────────────────────────────────────────────────────────
  void upsertBcc(Bcc r) {
    ContentValues cv = new ContentValues();
    cv.put("d", r.d);
    cv.put("cur", r.cur);
    if (r.oficial != null) cv.put("oficial", r.oficial); else cv.putNull("oficial");
    if (r.publica != null) cv.put("publica", r.publica); else cv.putNull("publica");
    if (r.especial != null) cv.put("especial", r.especial); else cv.putNull("especial");
    getWritableDatabase().insertWithOnConflict("bcc", null, cv, SQLiteDatabase.CONFLICT_REPLACE);
  }

  List<Bcc> bccByCur(String cur) {
    List<Bcc> out = new ArrayList<>();
    try (Cursor c = getReadableDatabase().rawQuery(
        "SELECT d, oficial, publica, especial FROM bcc WHERE cur=? ORDER BY d ASC", new String[]{cur})) {
      while (c.moveToNext()) {
        Bcc r = new Bcc();
        r.d = c.getString(0);
        r.cur = cur;
        r.oficial = c.isNull(1) ? null : c.getDouble(1);
        r.publica = c.isNull(2) ? null : c.getDouble(2);
        r.especial = c.isNull(3) ? null : c.getDouble(3);
        out.add(r);
      }
    }
    return out;
  }

  // ── El Toque ───────────────────────────────────────────────────────────────
  List<Et> etByCur(String cur) {
    List<Et> out = new ArrayList<>();
    try (Cursor c = getReadableDatabase().rawQuery(
        "SELECT d, v, n, src FROM et WHERE cur=? ORDER BY d ASC", new String[]{cur})) {
      while (c.moveToNext()) {
        Et r = new Et();
        r.d = c.getString(0);
        r.cur = cur;
        r.v = c.getDouble(1);
        r.n = c.isNull(2) ? null : c.getInt(2);
        r.src = c.isNull(3) ? null : c.getString(3);
        out.add(r);
      }
    }
    return out;
  }

  /** Valor publicado en la página de El Toque: manda sobre el histórico del gráfico para esa fecha. */
  void upsertEtPage(String d, String cur, double v) {
    Integer n = null;
    try (Cursor c = getReadableDatabase().rawQuery("SELECT n FROM et WHERE d=? AND cur=?", new String[]{d, cur})) {
      if (c.moveToFirst() && !c.isNull(0)) n = c.getInt(0);
    }
    ContentValues cv = new ContentValues();
    cv.put("d", d);
    cv.put("cur", cur);
    cv.put("v", v);
    if (n != null) cv.put("n", n); else cv.putNull("n");
    cv.put("src", "page");
    getWritableDatabase().insertWithOnConflict("et", null, cv, SQLiteDatabase.CONFLICT_REPLACE);
  }

  /** Rellena una fecha pasada con la serie diaria del gráfico, sin pisar un valor publicado. */
  void upsertEtChart(String d, String cur, double v, Integer n) {
    String src = null;
    Integer oldN = null;
    try (Cursor c = getReadableDatabase().rawQuery("SELECT src, n FROM et WHERE d=? AND cur=?", new String[]{d, cur})) {
      if (c.moveToFirst()) {
        src = c.isNull(0) ? null : c.getString(0);
        oldN = c.isNull(1) ? null : c.getInt(1);
      }
    }
    SQLiteDatabase w = getWritableDatabase();
    if (src == null) {
      ContentValues cv = new ContentValues();
      cv.put("d", d);
      cv.put("cur", cur);
      cv.put("v", v);
      if (n != null) cv.put("n", n); else cv.putNull("n");
      cv.put("src", "chart");
      w.insertWithOnConflict("et", null, cv, SQLiteDatabase.CONFLICT_REPLACE);
    } else if ("chart".equals(src)) {
      ContentValues cv = new ContentValues();
      cv.put("v", v);
      if (n != null) cv.put("n", n);
      w.update("et", cv, "d=? AND cur=?", new String[]{d, cur});
    } else {
      // Fila publicada (page): conserva su valor; solo completa el conteo si faltaba.
      if (n != null && oldN == null) {
        ContentValues cv = new ContentValues();
        cv.put("n", n);
        w.update("et", cv, "d=? AND cur=?", new String[]{d, cur});
      }
    }
  }

  void setEtCount(String d, String cur, Integer n) {
    if (n == null) return;
    ContentValues cv = new ContentValues();
    cv.put("n", n);
    getWritableDatabase().update("et", cv, "d=? AND cur=?", new String[]{d, cur});
  }

  // ── extremos ───────────────────────────────────────────────────────────────
  String maxEtDate() {
    return scalar("SELECT MAX(d) FROM et");
  }

  String maxBccDate() {
    return scalar("SELECT MAX(d) FROM bcc");
  }

  int countEt() {
    String s = scalar("SELECT COUNT(*) FROM et");
    try { return s == null ? 0 : Integer.parseInt(s); } catch (Exception e) { return 0; }
  }

  private String scalar(String sql) {
    try (Cursor c = getReadableDatabase().rawQuery(sql, null)) {
      if (c.moveToFirst() && !c.isNull(0)) return c.getString(0);
    }
    return null;
  }
}
