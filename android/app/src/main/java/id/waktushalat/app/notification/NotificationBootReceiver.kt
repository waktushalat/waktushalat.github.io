package id.waktushalat.app.notification

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class NotificationBootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val handled = setOf(
            Intent.ACTION_BOOT_COMPLETED,
            Intent.ACTION_MY_PACKAGE_REPLACED,
            Intent.ACTION_TIME_CHANGED,
            Intent.ACTION_TIMEZONE_CHANGED,
            "android.app.action.SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED"
        )
        if (intent.action !in handled) return
        val config = NotificationPrefs.load(context)
        if (config != null && NotificationPrefs.pending(context) > 0) {
            PrayerNotificationScheduler.schedule(context, config)
        }
        if (NotificationPrefs.isStickyEnabled(context)) {
            StickyNotificationHelper.showOrUpdate(context)
        }
    }
}
