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
  private static final int VERSION = 3;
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
    if (oldVersion < 2) {
      // v0.8 y anteriores podían guardar la fila "de hoy" del gráfico como si fuera el valor
      // publicado de El Toque. Se borra cualquier fila de hoy/futura procedente del gráfico
      // y se limpia el estado para forzar una sincronización inmediata.
      String today = TimeUtil.todayStr();
      db.execSQL("DELETE FROM et WHERE src='chart' AND d >= ?", new Object[]{today});
      db.execSQL("DELETE FROM meta WHERE k IN ('last_status','last_success','last_error','et_last_date','et_last_success','et_error','et_warning')");
    }
    if (oldVersion < 3) {
      // v1.0: El Toque solo admite valores reales capturados de su página oficial.
      // Se eliminan todas las filas procedentes del gráfico (src='chart') y se fuerza sincronizar.
      db.execSQL("DELETE FROM et WHERE src IS NULL OR (src != 'page' AND src != 'archive' AND src != 'history')");
      db.execSQL("DELETE FROM meta WHERE k IN ('last_status','last_success','last_error','et_last_date','et_last_success','et_error','et_warning','retry_count','retry_date')");
    }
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

  /** Inserta una observación de El Toque solo si esa fecha aún no existe (no sobrescribe valores reales ya guardados). */
  void insertEtIfAbsent(String d, String cur, double v, Integer n, String src) {
    try (Cursor c = getReadableDatabase().rawQuery("SELECT 1 FROM et WHERE d=? AND cur=? LIMIT 1", new String[]{d, cur})) {
      if (c.moveToFirst()) return;
    }
    ContentValues cv = new ContentValues();
    cv.put("d", d);
    cv.put("cur", cur);
    cv.put("v", v);
    if (n != null) cv.put("n", n); else cv.putNull("n");
    cv.put("src", src);
    getWritableDatabase().insertWithOnConflict("et", null, cv, SQLiteDatabase.CONFLICT_REPLACE);
  }

  boolean hasEtOn(String d, String cur) {
    try (Cursor c = getReadableDatabase().rawQuery("SELECT 1 FROM et WHERE d=? AND cur=? LIMIT 1", new String[]{d, cur})) {
      return c.moveToFirst();
    }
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
