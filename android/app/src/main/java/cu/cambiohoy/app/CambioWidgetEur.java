package cu.cambiohoy.app;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;

/** Widget 2×1 del euro: El Toque, BCC Seg. III y brecha. */
public class CambioWidgetEur extends AppWidgetProvider {
  @Override
  public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
    SyncScheduler.ensurePeriodic(context);
    WidgetUpdater.updateSingle(context, appWidgetManager, appWidgetIds, "EUR", R.color.eur);
  }
}
