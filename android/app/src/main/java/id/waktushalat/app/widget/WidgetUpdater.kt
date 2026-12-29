package id.waktushalat.app.widget

import android.app.PendingIntent
import android.app.AlarmManager
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.os.SystemClock
import android.widget.RemoteViews
import id.waktushalat.app.MainActivity
import id.waktushalat.app.R
import java.util.Calendar
import java.util.Locale
import java.util.TimeZone

object WidgetUpdater {
    const val ACTION_REFRESH_WIDGET = "id.waktushalat.app.ACTION_REFRESH_WIDGET"
    private const val REQUEST_CODE_REFRESH = 21000

    internal fun countdownSeconds(remainingMillis: Long): Long =
        ((remainingMillis.coerceAtLeast(0L) + 999L) / 1000L)

    fun updateAll(context: Context) {
        val manager = AppWidgetManager.getInstance(context)
        val ids = manager.getAppWidgetIds(ComponentName(context, WidgetProvider::class.java))
        ids.forEach { update(context, manager, it) }
    }

    fun update(context: Context, manager: AppWidgetManager, widgetId: Int) {
        val city = WidgetPrefs.getCity(context)
        val zone = TimeZone.getTimeZone("GMT%+03d:00".format(Locale.US, city.offset))
        val now = Calendar.getInstance(zone)
        val todaySchedule = PrayerTimes.calculate(
            now.get(Calendar.YEAR),
            now.get(Calendar.MONTH) + 1,
            now.get(Calendar.DAY_OF_MONTH),
            city
        )
        val prayers = listOf(
            "Subuh" to todaySchedule.subuh,
            "Dzuhur" to todaySchedule.dzuhur,
            "Ashar" to todaySchedule.ashar,
            "Maghrib" to todaySchedule.maghrib,
            "Isya" to todaySchedule.isya
        )
        val next = findNextPrayer(prayers, now)
        val isTomorrow = Calendar.getInstance(zone).apply { timeInMillis = next.targetMillis }
            .get(Calendar.DAY_OF_YEAR) != now.get(Calendar.DAY_OF_YEAR)
        val schedule = if (next.name == "Subuh" && isTomorrow) {
            val tomorrow = Calendar.getInstance(zone).apply {
                timeInMillis = now.timeInMillis
                add(Calendar.DAY_OF_YEAR, 1)
            }
            PrayerTimes.calculate(
                tomorrow.get(Calendar.YEAR),
                tomorrow.get(Calendar.MONTH) + 1,
                tomorrow.get(Calendar.DAY_OF_MONTH),
                city
            )
        } else {
            todaySchedule
        }
        val remainingMillis = next.targetMillis - now.timeInMillis
        val countdownSeconds = countdownSeconds(remainingMillis)

        val views = RemoteViews(context.packageName, R.layout.widget_prayer_times)
        val theme = WidgetPrefs.getTheme(context)
        val dark = theme == "dark" ||
            (theme == "system" &&
                (context.resources.configuration.uiMode and
                    android.content.res.Configuration.UI_MODE_NIGHT_MASK) ==
                android.content.res.Configuration.UI_MODE_NIGHT_YES)
        views.setInt(
            R.id.widget_root,
            "setBackgroundResource",
            if (dark) R.drawable.widget_background_dark else R.drawable.widget_background_light
        )
        val primaryText = Color.parseColor(if (dark) "#F8FAFC" else "#0F172A")
        val secondaryText = Color.parseColor(if (dark) "#94A3B8" else "#64748B")
        val accentText = Color.parseColor(if (dark) "#34D399" else "#059669")
        val nextPillBg = if (dark) R.drawable.widget_next_pill_dark else R.drawable.widget_next_pill_light

        views.setTextColor(R.id.widget_city, primaryText)
        views.setTextColor(R.id.widget_next, accentText)
        views.setTextColor(R.id.widget_countdown, primaryText)
        views.setTextColor(R.id.widget_subtitle, secondaryText)

        views.setTextViewText(R.id.widget_city, city.name)
        views.setTextViewText(R.id.widget_next, "${next.name} · ${next.time}")
        views.setChronometer(
            R.id.widget_countdown,
            SystemClock.elapsedRealtime() + countdownSeconds * 1000L,
            null,
            true
        )
        views.setChronometerCountDown(R.id.widget_countdown, true)
        views.setTextViewText(R.id.widget_subuh_time, schedule.subuh)
        views.setTextViewText(R.id.widget_dzuhur_time, schedule.dzuhur)
        views.setTextViewText(R.id.widget_ashar_time, schedule.ashar)
        views.setTextViewText(R.id.widget_maghrib_time, schedule.maghrib)
        views.setTextViewText(R.id.widget_isya_time, schedule.isya)

        val prayerViews = listOf(
            Triple("Subuh", R.id.widget_subuh, Pair(R.id.widget_subuh_label, R.id.widget_subuh_time)),
            Triple("Dzuhur", R.id.widget_dzuhur, Pair(R.id.widget_dzuhur_label, R.id.widget_dzuhur_time)),
            Triple("Ashar", R.id.widget_ashar, Pair(R.id.widget_ashar_label, R.id.widget_ashar_time)),
            Triple("Maghrib", R.id.widget_maghrib, Pair(R.id.widget_maghrib_label, R.id.widget_maghrib_time)),
            Triple("Isya", R.id.widget_isya, Pair(R.id.widget_isya_label, R.id.widget_isya_time))
        )
        for ((name, colId, textIds) in prayerViews) {
            val isNext = name == next.name
            views.setInt(colId, "setBackgroundResource", if (isNext) nextPillBg else 0)
            views.setTextColor(textIds.first, if (isNext) accentText else secondaryText)
            views.setTextColor(textIds.second, if (isNext) accentText else primaryText)
        }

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

    internal fun findNextPrayer(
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
