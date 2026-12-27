package id.waktushalat.app.widget

import android.app.PendingIntent
import android.app.AlarmManager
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
    const val ACTION_REFRESH_WIDGET = "id.waktushalat.app.ACTION_REFRESH_WIDGET"
    private const val REQUEST_CODE_REFRESH = 21000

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
        val prayers = listOf(
            "Subuh" to schedule.subuh,
            "Dzuhur" to schedule.dzuhur,
            "Ashar" to schedule.ashar,
            "Maghrib" to schedule.maghrib,
            "Isya" to schedule.isya
        )
        val next = findNextPrayer(prayers, now)
        val remainingMillis = next.targetMillis - now.timeInMillis

        val views = RemoteViews(context.packageName, R.layout.widget_prayer_times)
        views.setTextViewText(R.id.widget_city, city.name)
        views.setTextViewText(R.id.widget_next, "${next.name} · ${next.time}")
        views.setChronometer(
            R.id.widget_countdown,
            System.currentTimeMillis() + remainingMillis,
            null,
            true
        )
        views.setChronometerCountDown(R.id.widget_countdown, true)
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
        scheduleNextUpdate(context, next.targetMillis)
    }

    data class NextPrayer(
        val name: String,
        val time: String,
        val targetMillis: Long
    )

    private fun findNextPrayer(
        prayers: List<Pair<String, String>>,
        now: Calendar
    ): NextPrayer {
        for ((name, time) in prayers) {
            val target = Calendar.getInstance(now.timeZone).apply {
                timeInMillis = now.timeInMillis
                val parts = time.split(":")
                set(Calendar.HOUR_OF_DAY, parts[0].toInt())
                set(Calendar.MINUTE, parts[1].toInt())
                set(Calendar.SECOND, 0)
                set(Calendar.MILLISECOND, 0)
            }
            if (target.timeInMillis > now.timeInMillis) {
                return NextPrayer(name, time, target.timeInMillis)
            }
        }
        val (name, time) = prayers.first()
        val target = Calendar.getInstance(now.timeZone).apply {
            timeInMillis = now.timeInMillis
            add(Calendar.DAY_OF_YEAR, 1)
            val parts = time.split(":")
            set(Calendar.HOUR_OF_DAY, parts[0].toInt())
            set(Calendar.MINUTE, parts[1].toInt())
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
        }
        return NextPrayer(name, time, target.timeInMillis)
    }

    private fun scheduleNextUpdate(context: Context, triggerMillis: Long) {
        val manager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val intent = Intent(context, WidgetProvider::class.java).apply {
            action = ACTION_REFRESH_WIDGET
        }
        val pending = PendingIntent.getBroadcast(
            context,
            REQUEST_CODE_REFRESH,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        manager.cancel(pending)
        if (android.os.Build.VERSION.SDK_INT < android.os.Build.VERSION_CODES.S ||
            manager.canScheduleExactAlarms()
        ) {
            manager.setExactAndAllowWhileIdle(
                AlarmManager.RTC_WAKEUP,
                triggerMillis,
                pending
            )
        } else {
            manager.setAndAllowWhileIdle(
                AlarmManager.RTC_WAKEUP,
                triggerMillis,
                pending
            )
        }
    }

    fun cancelScheduledUpdate(context: Context) {
        val manager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val intent = Intent(context, WidgetProvider::class.java).apply {
            action = ACTION_REFRESH_WIDGET
        }
        val pending = PendingIntent.getBroadcast(
            context,
            REQUEST_CODE_REFRESH,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        manager.cancel(pending)
        pending.cancel()
    }
}
