package id.waktushalat.app.widget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews
import id.waktushalat.app.MainActivity
import id.waktushalat.app.R
import java.util.Calendar
import java.util.Locale
import java.util.TimeZone

object WidgetUpdater {
    fun updateAll(context: Context) {
        val manager = AppWidgetManager.getInstance(context)
        val ids = manager.getAppWidgetIds(ComponentName(context, WidgetProvider::class.java))
        ids.forEach { update(context, manager, it) }
    }

    fun update(context: Context, manager: AppWidgetManager, widgetId: Int) {
        val city = WidgetPrefs.getCity(context)
        val zone = TimeZone.getTimeZone("GMT%+03d:00".format(Locale.US, city.offset))
        val now = Calendar.getInstance(zone)
        val schedule = PrayerTimes.calculate(
            now.get(Calendar.YEAR),
            now.get(Calendar.MONTH) + 1,
            now.get(Calendar.DAY_OF_MONTH),
            city
        )
        val currentMinutes = now.get(Calendar.HOUR_OF_DAY) * 60 + now.get(Calendar.MINUTE)
        val prayers = listOf(
            "Subuh" to schedule.subuh,
            "Dzuhur" to schedule.dzuhur,
            "Ashar" to schedule.ashar,
            "Maghrib" to schedule.maghrib,
            "Isya" to schedule.isya
        )
        val next = prayers.firstOrFirstTomorrow(currentMinutes)
        val remaining = if (next.first == "Subuh" && next.second <= currentMinutes) {
            1440 - currentMinutes + next.second
        } else {
            next.second - currentMinutes
        }

        val views = RemoteViews(context.packageName, R.layout.widget_prayer_times)
        views.setTextViewText(R.id.widget_city, city.name)
        views.setTextViewText(R.id.widget_next, "${next.first} · ${minutesToTime(next.second)}")
        views.setTextViewText(R.id.widget_countdown, formatDuration(remaining))
        views.setTextViewText(R.id.widget_subuh, "Subuh\n${schedule.subuh}")
        views.setTextViewText(R.id.widget_dzuhur, "Dzuhur\n${schedule.dzuhur}")
        views.setTextViewText(R.id.widget_ashar, "Ashar\n${schedule.ashar}")
        views.setTextViewText(R.id.widget_maghrib, "Maghrib\n${schedule.maghrib}")
        views.setTextViewText(R.id.widget_isya, "Isya\n${schedule.isya}")

        val openApp = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP
        }
        val pendingIntent = PendingIntent.getActivity(
            context,
            0,
            openApp,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        views.setOnClickPendingIntent(R.id.widget_root, pendingIntent)
        manager.updateAppWidget(widgetId, views)
    }

    private fun List<Pair<String, String>>.firstOrFirstTomorrow(current: Int): Pair<String, Int> {
        val parsed = map { (name, time) -> name to timeToMinutes(time) }
        return parsed.firstOrNull { (_, minutes) -> minutes > current }
            ?: parsed.first()
    }

    private fun timeToMinutes(time: String): Int {
        val parts = time.split(":")
        return parts[0].toInt() * 60 + parts[1].toInt()
    }

    private fun minutesToTime(minutes: Int): String =
        String.format(Locale.US, "%02d:%02d", minutes / 60, minutes % 60)

    private fun formatDuration(totalMinutes: Int): String {
        val hours = totalMinutes / 60
        val minutes = totalMinutes % 60
        return String.format(Locale.US, "%02d:%02d:00", hours, minutes)
    }
}
