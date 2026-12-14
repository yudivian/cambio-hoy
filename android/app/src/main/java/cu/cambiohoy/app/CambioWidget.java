package cu.cambiohoy.app;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;

/** Widget 4×2 con USD y EUR. */
public class CambioWidget extends AppWidgetProvider {
  @Override
  public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
    SyncScheduler.ensurePeriodic(context);
    WidgetUpdater.updateCombined(context, appWidgetManager, appWidgetIds);
  }
}
