package id.waktushalat.app.widget

import java.util.Calendar
import java.util.GregorianCalendar
import java.util.Locale
import java.util.TimeZone
import kotlin.math.acos
import kotlin.math.atan
import kotlin.math.atan2
import kotlin.math.ceil
import kotlin.math.cos
import kotlin.math.floor
import kotlin.math.sin
import kotlin.math.tan

data class PrayerSchedule(
    val imsak: String,
    val subuh: String,
    val terbit: String,
    val dhuha: String,
    val dzuhur: String,
    val ashar: String,
    val maghrib: String,
    val isya: String
) {
    fun values(): List<Pair<String, String>> = listOf(
        "Imsak" to imsak,
        "Subuh" to subuh,
        "Terbit" to terbit,
        "Dhuha" to dhuha,
        "Dzuhur" to dzuhur,
        "Ashar" to ashar,
        "Maghrib" to maghrib,
        "Isya" to isya
    )
}

object PrayerTimes {
    private const val R = Math.PI / 180.0

    private fun sinDegrees(value: Double) = sin(value * R)
    private fun cosDegrees(value: Double) = cos(value * R)
    private fun tanDegrees(value: Double) = tan(value * R)

    private fun mod24(value: Double): Double = ((value % 24.0) + 24.0) % 24.0

    private data class Sun(val declination: Double, val equationOfTime: Double)

    private fun sun(jd: Double): Sun {
        val d = jd - 2451545.0
        val g = 357.529 + 0.98560028 * d
        val q = 280.459 + 0.98564736 * d
        val longitude = q + 1.915 * sinDegrees(g) + 0.020 * sinDegrees(2 * g)
        val obliquity = 23.439 - 0.00000036 * d
        val ra = atan2(
            cosDegrees(obliquity) * sinDegrees(longitude),
            cosDegrees(longitude)
        ) / R / 15.0
        var eqt = q / 15.0 - mod24(ra)
        eqt = mod24(eqt + 12.0) - 12.0
        val declination = kotlin.math.asin(
            sinDegrees(obliquity) * sinDegrees(longitude)
        ) / R
        return Sun(declination, eqt)
    }

    private fun julianDay(year: Int, month: Int, day: Int, offset: Int): Double {
        val utc = GregorianCalendar(TimeZone.getTimeZone("UTC"))
        utc.clear()
        utc.set(year, month - 1, day, 0, 0, 0)
        return utc.timeInMillis / 86400000.0 + 2440587.5 - offset / 24.0
    }

    fun calculate(year: Int, month: Int, day: Int, city: City): PrayerSchedule {
        require(year in 1..9999 && month in 1..12 && day in 1..31) {
            "Tanggal jadwal sholat tidak valid"
        }
        val dateCheck = GregorianCalendar(TimeZone.getTimeZone("UTC")).apply {
            clear()
            set(year, month - 1, day)
        }
        require(
            dateCheck.get(Calendar.YEAR) == year &&
                dateCheck.get(Calendar.MONTH) == month - 1 &&
                dateCheck.get(Calendar.DAY_OF_MONTH) == day
        ) { "Tanggal jadwal sholat tidak valid" }
        require(city.latitude in -90.0..90.0 && city.longitude in -180.0..180.0) {
            "Koordinat lokasi tidak valid"
        }
        val jd0 = julianDay(year, month, day, city.offset)

        fun noon(t: Double): Double =
            12.0 + city.offset - city.longitude / 15.0 - sun(jd0 + t / 24.0).equationOfTime

        fun atAltitude(altitude: (Double) -> Double, direction: Double, start: Double): Double {
            var t = start
            repeat(2) {
                val solar = sun(jd0 + t / 24.0)
                val a = altitude(solar.declination)
                val c = (
                    sinDegrees(a) -
                        sinDegrees(city.latitude) * sinDegrees(solar.declination)
                    ) / (
                    cosDegrees(city.latitude) * cosDegrees(solar.declination)
                    )
                require(c.isFinite()) { "Posisi Matahari tidak valid untuk lokasi ini" }
                t = noon(t) + direction * acos(c.coerceIn(-1.0, 1.0)) / R / 15.0
            }
            return t
        }

        fun ashar(declination: Double): Double =
            atan(1.0 / (1.0 + tanDegrees(kotlin.math.abs(city.latitude - declination)))) / R

        fun minute(time: Double, correction: Int, roundUp: Boolean = true): Int {
            val value = if (roundUp) ceil(time * 60.0) else floor(time * 60.0)
            return value.toInt() + correction
        }

        fun format(totalMinutes: Int): String {
            val normalized = ((totalMinutes % 1440) + 1440) % 1440
            val hours = normalized / 60
            val minutes = normalized % 60
            return String.format(Locale.US, "%02d:%02d", hours, minutes)
        }

        val subuh = minute(atAltitude({ -20.0 }, -1.0, 5.0), 2)
        val imsak = subuh - 11
        val terbit = minute(atAltitude({ -0.833 }, -1.0, 6.0), -3, false)
        val dhuha = minute(atAltitude({ 4.5 }, -1.0, 6.0), 2)
        val dzuhur = minute(noon(12.0), 3)
        val asharTime = minute(atAltitude(::ashar, 1.0, 15.0), 2)
        val maghrib = minute(atAltitude({ -0.833 }, 1.0, 18.0), 3)
        val isya = minute(atAltitude({ -18.0 }, 1.0, 19.0), 2)

        return PrayerSchedule(
            format(imsak),
            format(subuh),
            format(terbit),
            format(dhuha),
            format(dzuhur),
            format(asharTime),
            format(maghrib),
            format(isya)
        )
    }
}
