package cu.cambiohoy.app;

import android.app.job.JobParameters;
import android.app.job.JobService;

/** Ejecuta la sincronización en segundo plano para JobScheduler. */
public class SyncJobService extends JobService {
  @Override
  public boolean onStartJob(final JobParameters params) {
    final android.content.Context app = getApplicationContext();
    final int jobId = params.getJobId();
    new Thread(new Runnable() {
      @Override public void run() {
        try {
          // El job periódico solo descarga si de verdad hace falta (nuevo día o datos incompletos).
          if (jobId == SyncScheduler.JOB_PERIODIC && !SyncEngine.isStale(app)) {
            jobFinished(params, false);
            return;
          }
          SyncEngine.Result r = null;
          try {
            r = SyncEngine.sync(app);
          } catch (Throwable ignored) {
          }
          try {
            if (r != null) SyncScheduler.afterSync(app, r, jobId);
          } catch (Throwable ignored) {}
        } finally {
          try { jobFinished(params, false); } catch (Throwable ignored) {}
        }
      }
    }, "cambiohoy-sync").start();
    return true;
  }

  @Override
  public boolean onStopJob(JobParameters params) {
    return true;
  }
}
