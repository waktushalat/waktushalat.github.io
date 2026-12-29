package id.waktushalat.app.notification

import android.content.Context
import org.json.JSONArray

object NotificationPrefs {
    private const val PREFS = "waktu_sholat_notifications"
    private const val CITY = "city"
    private const val LATITUDE = "latitude"
    private const val LONGITUDE = "longitude"
    private const val OFFSET = "offset"
    private const val ENABLED = "enabled"
    private const val BEFORE = "before"
    private const val PENDING = "pending"
    private const val STICKY = "sticky"

    data class Config(
        val city: String,
        val latitude: Double,
        val longitude: Double,
        val offset: Int,
        val enabled: Set<String>,
        val beforeMinutes: Int
    )

    fun save(context: Context, config: Config) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putString(CITY, config.city)
            .putString("latitude_exact", config.latitude.toString())
            .putString("longitude_exact", config.longitude.toString())
            .putInt(OFFSET, config.offset)
            .putString(ENABLED, JSONArray(config.enabled.toList()).toString())
            .putInt(BEFORE, config.beforeMinutes)
            .apply()
    }

    fun load(context: Context): Config? {
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val city = prefs.getString(CITY, null) ?: return null
        val enabledJson = prefs.getString(ENABLED, "[]") ?: "[]"
        val enabled = buildSet {
            val array = JSONArray(enabledJson)
            for (index in 0 until array.length()) add(array.getString(index))
        }
        return Config(
            city,
            prefs.getString("latitude_exact", null)?.toDouble() ?: prefs.getFloat(LATITUDE, 0f).toDouble(),
            prefs.getString("longitude_exact", null)?.toDouble() ?: prefs.getFloat(LONGITUDE, 0f).toDouble(),
            prefs.getInt(OFFSET, 7),
            enabled,
            prefs.getInt(BEFORE, 0)
        )
    }

    fun setPending(context: Context, count: Int) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit().putInt(PENDING, count).apply()
    }

    fun pending(context: Context): Int =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getInt(PENDING, 0)

    fun setStickyEnabled(context: Context, enabled: Boolean) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit().putBoolean(STICKY, enabled).apply()
    }

    fun isStickyEnabled(context: Context): Boolean =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean(STICKY, false)

    fun clear(context: Context) {
        val sticky = isStickyEnabled(context)
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .clear()
            .putBoolean(STICKY, sticky)
            .apply()
    }
}
