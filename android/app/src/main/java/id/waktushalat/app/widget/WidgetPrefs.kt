package id.waktushalat.app.widget

import android.content.Context

object WidgetPrefs {
    private const val PREFS = "waktu_sholat_widget"
    private const val CITY = "city"
    private const val THEME = "theme"

    fun getCity(context: Context): City {
        val name = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .getString(CITY, "Jakarta")
        return CityData.get(name)
    }

    fun setCity(context: Context, name: String) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit()
            .putString(CITY, name)
            .apply()
    }

    fun getTheme(context: Context): String =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .getString(THEME, "system") ?: "system"

    fun setTheme(context: Context, theme: String) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit()
            .putString(THEME, theme)
            .apply()
    }
}
