package id.waktushalat.app.notification

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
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

        val compactSummary =
            "Subuh ${schedule.subuh} · Dzuhur ${schedule.dzuhur} · Ashar ${schedule.ashar} · Maghrib ${schedule.maghrib} · Isya ${schedule.isya}"
        val expandedSummary =
            "Subuh ${schedule.subuh}  |  Dzuhur ${schedule.dzuhur}  |  Ashar ${schedule.ashar}\nMaghrib ${schedule.maghrib}  |  Isya ${schedule.isya}"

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
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle("${next.name} ${next.time} · ${city.name}")
            .setContentText(compactSummary)
            .setStyle(NotificationCompat.BigTextStyle().bigText(expandedSummary))
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setCategory(NotificationCompat.CATEGORY_STATUS)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setWhen(next.targetMillis)
            .setUsesChronometer(true)
            .setChronometerCountDown(true)
            .setContentIntent(pendingIntent)
            .build()

        NotificationManagerCompat.from(context).notify(NOTIFICATION_ID, notification)
        scheduleRefresh(context, next.targetMillis + 1000L)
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
