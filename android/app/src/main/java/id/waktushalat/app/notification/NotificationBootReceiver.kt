package id.waktushalat.app.notification

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class NotificationBootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Intent.ACTION_BOOT_COMPLETED &&
            intent.action != Intent.ACTION_LOCKED_BOOT_COMPLETED
        ) return
        val config = NotificationPrefs.load(context)
        if (config != null && NotificationPrefs.pending(context) > 0) {
            PrayerNotificationScheduler.schedule(context, config)
        }
        if (NotificationPrefs.isStickyEnabled(context)) {
            StickyNotificationHelper.showOrUpdate(context)
        }
    }
}
