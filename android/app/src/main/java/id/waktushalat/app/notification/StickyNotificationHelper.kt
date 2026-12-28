package id.waktushalat.app.notification

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Color
import android.os.Build
import android.os.SystemClock
import android.widget.RemoteViews
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import id.waktushalat.app.MainActivity
import id.waktushalat.app.R
import id.waktushalat.app.widget.City
import id.waktushalat.app.widget.PrayerTimes
import id.waktushalat.app.widget.WidgetPrefs
import id.waktushalat.app.widget.WidgetUpdater
import java.util.Calendar
import java.util.Locale
import java.util.TimeZone

object StickyNotificationHelper {
    const val ACTION_REFRESH_STICKY = "id.waktushalat.app.ACTION_REFRESH_STICKY"
    private const val CHANNEL_ID = "prayer-sticky-v1"
    private const val NOTIFICATION_ID = 40001
    private const val REQUEST_CODE_STICKY_REFRESH = 40002

    fun showOrUpdate(context: Context) {
        if (!NotificationPrefs.isStickyEnabled(context)) {
            cancel(context)
            return
        }
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Jadwal Sholat Selalu Aktif",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Menampilkan jadwal sholat hari ini secara terus-menerus"
                setShowBadge(false)
            }
            manager.createNotificationChannel(channel)
        }

        val config = NotificationPrefs.load(context)
        val city = if (config != null) {
            City(config.city, config.latitude, config.longitude, config.offset)
        } else {
            WidgetPrefs.getCity(context)
        }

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
        val next = WidgetUpdater.findNextPrayer(prayers, now)
        val remainingMillis = (next.targetMillis - now.timeInMillis).coerceAtLeast(0L)
        val progress = calculateProgress(prayers, next, now)

        val dark = (context.resources.configuration.uiMode and
            Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
        val primaryText = Color.parseColor(if (dark) "#F8FAFC" else "#0F172A")
        val secondaryText = Color.parseColor(if (dark) "#94A3B8" else "#64748B")
        val accentText = Color.parseColor(if (dark) "#34D399" else "#059669")
        val nextPillBg = if (dark) R.drawable.widget_next_pill_dark else R.drawable.widget_next_pill_light
        val baseElapsed = SystemClock.elapsedRealtime() + remainingMillis

        val compactViews = RemoteViews(context.packageName, R.layout.notification_sticky_compact).apply {
            setTextViewText(R.id.notif_title, "${next.name} · ${next.time}")
            setTextViewText(R.id.notif_city, city.name)
            setTextColor(R.id.notif_title, primaryText)
            setTextColor(R.id.notif_city, secondaryText)
            setTextColor(R.id.notif_countdown, accentText)
            setChronometer(R.id.notif_countdown, baseElapsed, null, true)
            setChronometerCountDown(R.id.notif_countdown, true)
            setProgressBar(R.id.notif_progress, 100, progress, false)
        }

        val expandedViews = RemoteViews(context.packageName, R.layout.notification_sticky_expanded).apply {
            setTextViewText(R.id.notif_title, "Menuju ${next.name} · ${next.time}")
            setTextViewText(R.id.notif_city, city.name)
            setTextColor(R.id.notif_title, primaryText)
            setTextColor(R.id.notif_city, secondaryText)
            setTextColor(R.id.notif_countdown, accentText)
            setChronometer(R.id.notif_countdown, baseElapsed, null, true)
            setChronometerCountDown(R.id.notif_countdown, true)
            setProgressBar(R.id.notif_progress, 100, progress, false)

            setTextViewText(R.id.notif_subuh_time, schedule.subuh)
            setTextViewText(R.id.notif_dzuhur_time, schedule.dzuhur)
            setTextViewText(R.id.notif_ashar_time, schedule.ashar)
            setTextViewText(R.id.notif_maghrib_time, schedule.maghrib)
            setTextViewText(R.id.notif_isya_time, schedule.isya)

            val cols = listOf(
                Triple("Subuh", R.id.notif_subuh, Pair(R.id.notif_subuh_label, R.id.notif_subuh_time)),
                Triple("Dzuhur", R.id.notif_dzuhur, Pair(R.id.notif_dzuhur_label, R.id.notif_dzuhur_time)),
                Triple("Ashar", R.id.notif_ashar, Pair(R.id.notif_ashar_label, R.id.notif_ashar_time)),
                Triple("Maghrib", R.id.notif_maghrib, Pair(R.id.notif_maghrib_label, R.id.notif_maghrib_time)),
                Triple("Isya", R.id.notif_isya, Pair(R.id.notif_isya_label, R.id.notif_isya_time))
            )
            for ((name, colId, textIds) in cols) {
                val isNext = name == next.name
                setInt(colId, "setBackgroundResource", if (isNext) nextPillBg else 0)
                setTextColor(textIds.first, if (isNext) accentText else secondaryText)
                setTextColor(textIds.second, if (isNext) accentText else primaryText)
            }
        }

        val openApp = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP
        }
        val pendingIntent = PendingIntent.getActivity(
            context,
            NOTIFICATION_ID,
            openApp,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val notification = NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_prayer)
            .setContentTitle("${next.name} ${next.time} · ${city.name}")
            .setContentText("Subuh ${schedule.subuh} · Dzuhur ${schedule.dzuhur} · Ashar ${schedule.ashar} · Maghrib ${schedule.maghrib} · Isya ${schedule.isya}")
            .setStyle(NotificationCompat.DecoratedCustomViewStyle())
            .setCustomContentView(compactViews)
            .setCustomBigContentView(expandedViews)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setCategory(NotificationCompat.CATEGORY_STATUS)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setContentIntent(pendingIntent)
            .build()

        NotificationManagerCompat.from(context).notify(NOTIFICATION_ID, notification)
        scheduleRefresh(context, next.targetMillis + 1000L)
    }

    private fun calculateProgress(
        prayers: List<Pair<String, String>>,
        next: WidgetUpdater.NextPrayer,
        now: Calendar
    ): Int {
        val nextIndex = prayers.indexOfFirst { it.first == next.name }.coerceAtLeast(0)
        val prevIndex = if (nextIndex == 0) prayers.lastIndex else nextIndex - 1
        val prevParts = prayers[prevIndex].second.split(":")
        val prevCal = Calendar.getInstance(now.timeZone).apply {
            timeInMillis = next.targetMillis
            if (nextIndex == 0) add(Calendar.DAY_OF_YEAR, -1)
            set(Calendar.HOUR_OF_DAY, prevParts[0].toInt())
            set(Calendar.MINUTE, prevParts[1].toInt())
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
        }
        val total = (next.targetMillis - prevCal.timeInMillis).coerceAtLeast(1L)
        val elapsed = (now.timeInMillis - prevCal.timeInMillis).coerceIn(0L, total)
        return ((elapsed * 100L) / total).toInt().coerceIn(4, 100)
    }

    fun cancel(context: Context) {
        NotificationManagerCompat.from(context).cancel(NOTIFICATION_ID)
        val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val intent = Intent(context, PrayerAlarmReceiver::class.java).apply {
            action = ACTION_REFRESH_STICKY
        }
        val pending = PendingIntent.getBroadcast(
            context,
            REQUEST_CODE_STICKY_REFRESH,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        alarmManager.cancel(pending)
        pending.cancel()
    }

    private fun scheduleRefresh(context: Context, triggerMillis: Long) {
        val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val intent = Intent(context, PrayerAlarmReceiver::class.java).apply {
            action = ACTION_REFRESH_STICKY
        }
        val pending = PendingIntent.getBroadcast(
            context,
            REQUEST_CODE_STICKY_REFRESH,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        alarmManager.cancel(pending)
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarmManager.canScheduleExactAlarms()) {
            alarmManager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerMillis, pending)
        } else {
            alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerMillis, pending)
        }
    }
}
