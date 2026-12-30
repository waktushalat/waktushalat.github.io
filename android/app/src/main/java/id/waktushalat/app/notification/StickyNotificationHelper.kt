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
        val rawNext = WidgetUpdater.findNextPrayer(prayers, now)
        val isAfterIsya = rawNext.name == "Subuh" && rawNext.targetMillis > now.timeInMillis &&
            Calendar.getInstance(zone).apply { timeInMillis = rawNext.targetMillis }
                .get(Calendar.DAY_OF_YEAR) != now.get(Calendar.DAY_OF_YEAR)
        val displaySchedule = if (isAfterIsya) {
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
            schedule
        }
        val next = if (isAfterIsya) {
            val tomorrow = Calendar.getInstance(zone).apply {
                timeInMillis = now.timeInMillis
                add(Calendar.DAY_OF_YEAR, 1)
            }
            val parts = displaySchedule.subuh.split(":")
            tomorrow.set(Calendar.HOUR_OF_DAY, parts[0].toInt())
            tomorrow.set(Calendar.MINUTE, parts[1].toInt())
            tomorrow.set(Calendar.SECOND, 0)
            tomorrow.set(Calendar.MILLISECOND, 0)
            WidgetUpdater.NextPrayer("Subuh", displaySchedule.subuh, tomorrow.timeInMillis)
        } else {
            rawNext
        }
        val prevIsyaOverride = if (next.name == "Subuh" && !isAfterIsya) {
            val yesterday = Calendar.getInstance(zone).apply {
                timeInMillis = now.timeInMillis
                add(Calendar.DAY_OF_YEAR, -1)
            }
            PrayerTimes.calculate(
                yesterday.get(Calendar.YEAR),
                yesterday.get(Calendar.MONTH) + 1,
                yesterday.get(Calendar.DAY_OF_MONTH),
                city
            ).isya
        } else {
            null
        }
        val remainingMillis = (next.targetMillis - now.timeInMillis).coerceAtLeast(0L)
        val countdownSeconds = countdownSeconds(remainingMillis)
        val (progress, intervalMillis) = calculateProgress(prayers, next, now, prevIsyaOverride)

        val dark = (context.resources.configuration.uiMode and
            Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
        val primaryText = Color.parseColor(if (dark) "#F8FAFC" else "#0F172A")
        val secondaryText = Color.parseColor(if (dark) "#94A3B8" else "#64748B")
        val accentText = Color.parseColor(if (dark) "#34D399" else "#059669")
        val nextPillBg = if (dark) R.drawable.widget_next_pill_dark else R.drawable.widget_next_pill_light
        val baseElapsed = SystemClock.elapsedRealtime() + countdownSeconds * 1000L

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

            setTextViewText(R.id.notif_subuh_time, displaySchedule.subuh)
            setTextViewText(R.id.notif_dzuhur_time, displaySchedule.dzuhur)
            setTextViewText(R.id.notif_ashar_time, displaySchedule.ashar)
            setTextViewText(R.id.notif_maghrib_time, displaySchedule.maghrib)
            setTextViewText(R.id.notif_isya_time, displaySchedule.isya)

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
        val exactPrayerTrigger = next.targetMillis + 1000L
        val (nextProgressTrigger, refreshExact) = calculateRefreshTiming(
            now.timeInMillis,
            exactPrayerTrigger,
            intervalMillis
        )
        scheduleRefresh(context, nextProgressTrigger, exact = refreshExact)
    }

    internal fun calculateProgress(
        prayers: List<Pair<String, String>>,
        next: WidgetUpdater.NextPrayer,
        now: Calendar,
        prevTimeOverride: String? = null
    ): Pair<Int, Long> {
        val nextIndex = prayers.indexOfFirst { it.first == next.name }.coerceAtLeast(0)
        val prevIndex = if (nextIndex == 0) prayers.lastIndex else nextIndex - 1
        val prevTime = prevTimeOverride ?: prayers[prevIndex].second
        val prevParts = prevTime.split(":")
        // Build the previous boundary from the next target, then move it one day back
        // for Subuh. This keeps Isya->Subuh accurate through midnight.
        val prevCal = Calendar.getInstance(now.timeZone).apply {
            timeInMillis = next.targetMillis
            set(Calendar.HOUR_OF_DAY, prevParts[0].toInt())
            set(Calendar.MINUTE, prevParts[1].toInt())
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
            if (nextIndex == 0) {
                if (timeInMillis >= next.targetMillis) {
                    add(Calendar.DAY_OF_YEAR, -1)
                }
            }
        }
        val total = (next.targetMillis - prevCal.timeInMillis).coerceAtLeast(1L)
        val elapsed = (now.timeInMillis - prevCal.timeInMillis).coerceIn(0L, total)
        val percent = ((elapsed * 100L) / total).toInt().coerceIn(0, 100)
        return percent to total
    }

    internal fun calculateRefreshTiming(
        nowMillis: Long,
        prayerTriggerMillis: Long,
        intervalMillis: Long
    ): Pair<Long, Boolean> {
        // 2% of an interval balances bar accuracy and battery use. Android alarms
        // are deliberately at least 5 minutes apart and never more than 10 minutes.
        val stepMillis = (intervalMillis / 50L).coerceIn(300_000L, 600_000L)
        val nextBarTrigger = nowMillis + stepMillis
        return if (nextBarTrigger < prayerTriggerMillis) {
            nextBarTrigger to false
        } else {
            prayerTriggerMillis to true
        }
    }

    internal fun countdownSeconds(remainingMillis: Long): Long =
        WidgetUpdater.countdownSeconds(remainingMillis)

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

    private fun scheduleRefresh(context: Context, triggerMillis: Long, exact: Boolean) {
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
        // Waktu sholat boleh membangunkan HP; pembaruan bar tidak (hemat baterai)
        val type = if (exact) AlarmManager.RTC_WAKEUP else AlarmManager.RTC
        val exactAllowed = Build.VERSION.SDK_INT < Build.VERSION_CODES.S ||
            alarmManager.canScheduleExactAlarms()
        if (!exactAllowed) {
            alarmManager.setAndAllowWhileIdle(type, triggerMillis, pending)
        } else if (exact) {
            alarmManager.setExactAndAllowWhileIdle(type, triggerMillis, pending)
        } else {
            // set() boleh ditunda lama oleh Android; setExact + RTC tepat waktu tanpa membangunkan HP
            alarmManager.setExact(type, triggerMillis, pending)
        }
    }
}
