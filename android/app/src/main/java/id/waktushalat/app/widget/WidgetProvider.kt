package id.waktushalat.app.widget

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent

class WidgetProvider : AppWidgetProvider() {
    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray
    ) {
        appWidgetIds.forEach { WidgetUpdater.update(context, appWidgetManager, it) }
    }

    override fun onEnabled(context: Context) {
        WidgetUpdater.updateAll(context)
    }

    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)
        if (intent.action == Intent.ACTION_BOOT_COMPLETED ||
            intent.action == WidgetUpdater.ACTION_REFRESH_WIDGET
        ) {
            WidgetUpdater.updateAll(context)
        }
    }

    override fun onDisabled(context: Context) {
        WidgetUpdater.cancelScheduledUpdate(context)
    }
}
