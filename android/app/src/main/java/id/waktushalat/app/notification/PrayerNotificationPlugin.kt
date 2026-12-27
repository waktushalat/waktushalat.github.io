package id.waktushalat.app.notification

import android.app.AlarmManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.app.NotificationManagerCompat
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

@CapacitorPlugin(name = "PrayerNotifications")
class PrayerNotificationPlugin : Plugin() {
    @PluginMethod
    fun schedule(call: PluginCall) {
        val city = call.getString("city")
        val latitude = call.getDouble("latitude")
        val longitude = call.getDouble("longitude")
        val offset = call.getInt("offset")
        val before = call.getInt("beforeMinutes") ?: 0
        val enabledArray = call.getArray("enabled")
        if (city.isNullOrBlank() || latitude == null || longitude == null || offset == null || enabledArray == null) {
            call.reject("Konfigurasi notifikasi tidak lengkap.")
            return
        }
        val enabled = buildSet {
            for (index in 0 until enabledArray.length()) add(enabledArray.getString(index))
        }
        val config = NotificationPrefs.Config(city, latitude, longitude, offset, enabled, before)
        val count = PrayerNotificationScheduler.schedule(context, config)
        call.resolve(com.getcapacitor.JSObject().apply {
            put("count", count)
            put("exact", exactAlarmGranted())
        })
    }

    @PluginMethod
    fun status(call: PluginCall) {
        call.resolve(com.getcapacitor.JSObject().apply {
            put("display", if (NotificationManagerCompat.from(context).areNotificationsEnabled()) "granted" else "denied")
            put("exact", if (exactAlarmGranted()) "granted" else "denied")
            put("pending", NotificationPrefs.pending(context))
        })
    }

    @PluginMethod
    fun disable(call: PluginCall) {
        PrayerNotificationScheduler.disable(context)
        call.resolve()
    }

    @PluginMethod
    fun openExactSettings(call: PluginCall) {
        val intent = Intent(
            Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,
            Uri.parse("package:${context.packageName}")
        )
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
        call.resolve()
    }

    @PluginMethod
    fun openBatterySettings(call: PluginCall) {
        val intent = Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
        call.resolve()
    }

    private fun exactAlarmGranted(): Boolean {
        val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarmManager.canScheduleExactAlarms()
    }
}
