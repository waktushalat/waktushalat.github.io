package id.waktushalat.app.widget

import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

@CapacitorPlugin(name = "Widget")
class WidgetPlugin : Plugin() {
    @PluginMethod
    fun setCity(call: PluginCall) {
        val city = call.getString("city")
        if (city.isNullOrBlank()) {
            call.reject("Nama kota wajib diisi.")
            return
        }
        if (CityData.cities[city] == null) {
            call.reject("Kota tidak ditemukan.")
            return
        }

        WidgetPrefs.setCity(context, city)
        WidgetUpdater.updateAll(context)
        call.resolve()
    }

    @PluginMethod
    fun setTheme(call: PluginCall) {
        val theme = call.getString("theme")
        if (theme == null || theme !in setOf("system", "light", "dark")) {
            call.reject("Tema tidak valid.")
            return
        }
        WidgetPrefs.setTheme(context, theme)
        WidgetUpdater.updateAll(context)
        call.resolve()
    }
}
