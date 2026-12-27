package id.waktushalat.app.widget

import android.content.Context

object WidgetPrefs {
    private const val PREFS = "waktu_sholat_widget"
    private const val CITY = "city"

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
}
