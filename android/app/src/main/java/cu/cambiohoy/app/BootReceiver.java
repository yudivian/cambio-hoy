package cu.cambiohoy.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * Re-arma la actualización automática tras reiniciar el teléfono o actualizar la app,
 * aunque la persona no abra la app. El job pendiente con red se ejecuta cuando haya internet.
 */
public class BootReceiver extends BroadcastReceiver {
  @Override
  public void onReceive(Context context, Intent intent) {
    if (intent == null || intent.getAction() == null) return;
    String action = intent.getAction();
    if (!Intent.ACTION_BOOT_COMPLETED.equals(action)
        && !Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) return;
    try {
      Context app = context.getApplicationContext();
      SyncScheduler.ensurePeriodic(app);
      try { WidgetUpdater.updateAll(app); } catch (Throwable ignored) {}
      if (SyncEngine.isStale(app)) SyncScheduler.enqueueNow(app);
    } catch (Throwable ignored) {}
  }
}
