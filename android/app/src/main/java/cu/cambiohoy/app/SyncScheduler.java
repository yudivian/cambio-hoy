package cu.cambiohoy.app;

import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.Context;

/**
 * Sincronización en segundo plano con JobScheduler (sin dependencias externas):
 * - job periódico persistente cada 12 h con red (el servicio solo descarga si los datos están viejos);
 * - reintentos sin tope mientras falle o falte el dato de hoy, con espera creciente;
 * - un job pendiente con restricción de red se ejecuta en cuanto vuelva internet.
 */
final class SyncScheduler {
  private SyncScheduler() {}

  static final int JOB_PERIODIC = 1001;
  static final int JOB_NOW = 1002;
  static final int JOB_RETRY_A = 1003;
  static final int JOB_RETRY_B = 1004;

  private static final long MIN = 60_000L;
  private static final long HOUR = 3600_000L;

  private static JobScheduler js(Context ctx) {
    return (JobScheduler) ctx.getApplicationContext().getSystemService(Context.JOB_SCHEDULER_SERVICE);
  }

  /**
   * Job periódico persistente: despierta cada 12 h (flex 4 h) y exige red.
   * SyncJobService comprueba si los datos están viejos antes de descargar.
   */
  static void ensurePeriodic(Context ctx) {
    try {
      JobScheduler s = js(ctx);
      if (s == null) return;
      if (s.getPendingJob(JOB_PERIODIC) != null) return;
      JobInfo ji = new JobInfo.Builder(JOB_PERIODIC, new ComponentName(ctx, SyncJobService.class))
          .setPeriodic(12L * HOUR, 4L * HOUR)
          .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
          .setPersisted(true)
          .build();
      s.schedule(ji);
    } catch (Throwable ignored) {}
  }

  /** Intento inmediato (arranque, apertura, etc.). Si no hay red, espera a que vuelva. */
  static void enqueueNow(Context ctx) {
    try {
      JobScheduler s = js(ctx);
      if (s == null) return;
      JobInfo ji = new JobInfo.Builder(JOB_NOW, new ComponentName(ctx, SyncJobService.class))
          .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
          .setMinimumLatency(0)
          .build();
      s.schedule(ji);
    } catch (Throwable ignored) {}
  }

  /**
   * Tras cada sincronización: si quedó parcial/error o falta el dato de hoy, programa el siguiente
   * intento. No hay tope de reintentos: se reprograma mientras haga falta.
   * Si el teléfono está sin internet, el job queda pendiente con restricción de red y se ejecuta
   * en cuanto vuelva la conexión. Con red pero fallando: 15 min, 30 min, 1 h y luego cada 2 h.
   * Si solo falta la publicación del día: cada 1 h.
   */
  static void afterSync(Context ctx, SyncEngine.Result r) {
    afterSync(ctx, r, 0);
  }

  static void afterSync(Context ctx, SyncEngine.Result r, int runningJobId) {
    try {
      Context app = ctx.getApplicationContext();
      Db db = Db.get(app);
      JobScheduler s = js(app);
      String today = TimeUtil.todayStr();
      boolean hasToday = today.equals(db.maxEtDate()) && today.equals(db.maxBccDate());
      boolean needRetry = !r.ok || !hasToday;

      if (!needRetry) {
        if (s != null) {
          if (runningJobId != JOB_RETRY_A) s.cancel(JOB_RETRY_A);
          if (runningJobId != JOB_RETRY_B) s.cancel(JOB_RETRY_B);
        }
        db.setMeta("retry_count", "0");
        db.setMeta("retry_date", today);
        return;
      }
      if (s == null) return;

      String retryDate = db.getMeta("retry_date");
      int count = 0;
      if (today.equals(retryDate)) {
        try { count = Integer.parseInt(db.getMeta("retry_count")); } catch (Exception ignored) {}
      }
      int next = count + 1;
      db.setMeta("retry_date", today);
      db.setMeta("retry_count", String.valueOf(next));

      long latency;
      if (r.ok) {
        latency = HOUR; // solo falta que El Toque/BCC publiquen hoy
      } else if (next <= 1) {
        latency = 15 * MIN;
      } else if (next == 2) {
        latency = 30 * MIN;
      } else if (next == 3) {
        latency = HOUR;
      } else {
        latency = 2 * HOUR;
      }

      int jobId = (next % 2 == 0) ? JOB_RETRY_A : JOB_RETRY_B;
      int otherId = (next % 2 == 0) ? JOB_RETRY_B : JOB_RETRY_A;
      if (otherId != runningJobId) s.cancel(otherId);
      if (jobId == runningJobId) jobId = otherId;
      JobInfo ji = new JobInfo.Builder(jobId, new ComponentName(app, SyncJobService.class))
          .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
          .setMinimumLatency(latency)
          .setPersisted(true)
          .build();
      s.schedule(ji);
    } catch (Throwable ignored) {}
  }
}
