package id.waktushalat.app.notification

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import id.waktushalat.app.widget.City
import id.waktushalat.app.widget.PrayerTimes
import java.util.Calendar
import java.util.TimeZone

object PrayerNotificationScheduler {
    const val REQUEST_CODE_BASE = 30000
    const private val DAYS = 30

    @Synchronized
    fun schedule(context: Context, config: NotificationPrefs.Config): Int {
        val manager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        cancel(context)

        val city = City(config.city, config.latitude, config.longitude, config.offset)
        val zone = TimeZone.getTimeZone("GMT%+03d:00".format(java.util.Locale.US, config.offset))
        val now = Calendar.getInstance(zone)
        var count = 0

        for (day in 0 until DAYS) {
            val date = Calendar.getInstance(zone).apply {
                timeInMillis = now.timeInMillis
                add(Calendar.DAY_OF_YEAR, day)
            }
            val schedule = PrayerTimes.calculate(
                date.get(Calendar.YEAR),
                date.get(Calendar.MONTH) + 1,
                date.get(Calendar.DAY_OF_MONTH),
                city
            )
            val prayers = listOf(
                "Imsak" to schedule.imsak,
                "Subuh" to schedule.subuh,
                "Dzuhur" to schedule.dzuhur,
                "Ashar" to schedule.ashar,
                "Maghrib" to schedule.maghrib,
                "Isya" to schedule.isya
            )

            prayers.forEachIndexed { index, (name, time) ->
                if (name !in config.enabled) return@forEachIndexed
                val parts = time.split(":")
                val trigger = Calendar.getInstance(zone).apply {
                    timeInMillis = now.timeInMillis
                    add(Calendar.DAY_OF_YEAR, day)
                    set(Calendar.HOUR_OF_DAY, parts[0].toInt())
                    set(Calendar.MINUTE, parts[1].toInt())
                    set(Calendar.SECOND, 0)
                    set(Calendar.MILLISECOND, 0)
                    add(Calendar.MINUTE, -config.beforeMinutes)
                }
                if (trigger.timeInMillis <= System.currentTimeMillis()) return@forEachIndexed

                val id = REQUEST_CODE_BASE + day * 10 + index
                val intent = Intent(context, PrayerAlarmReceiver::class.java).apply {
                    putExtra("title", if (config.beforeMinutes == 0) "Waktu $name telah tiba" else "$name ${config.beforeMinutes} menit lagi")
                    putExtra("body", "$time · ${config.city} dan sekitarnya")
                    putExtra("id", id)
                }
                val pending = PendingIntent.getBroadcast(
                    context,
                    id,
                    intent,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                )
                val exactAllowed = Build.VERSION.SDK_INT < Build.VERSION_CODES.S ||
                    manager.canScheduleExactAlarms()
                if (exactAllowed) {
                    manager.setExactAndAllowWhileIdle(
                        AlarmManager.RTC_WAKEUP,
                        trigger.timeInMillis,
                        pending
                    )
                } else {
                    manager.setAndAllowWhileIdle(
                        AlarmManager.RTC_WAKEUP,
                        trigger.timeInMillis,
                        pending
                    )
                }
                count++
            }
        }

        NotificationPrefs.save(context, config)
        NotificationPrefs.setPending(context, count)
        NotificationRenewWorker.enqueue(context)
        return count
    }

    @Synchronized
    fun cancel(context: Context) {
        val manager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        for (id in REQUEST_CODE_BASE until REQUEST_CODE_BASE + DAYS * 10) {
            val intent = Intent(context, PrayerAlarmReceiver::class.java)
            val pending = PendingIntent.getBroadcast(
                context,
                id,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            manager.cancel(pending)
            pending.cancel()
        }
        NotificationPrefs.setPending(context, 0)
    }

    @Synchronized
    fun disable(context: Context) {
        cancel(context)
        NotificationRenewWorker.cancel(context)
        NotificationPrefs.clear(context)
    }
}
