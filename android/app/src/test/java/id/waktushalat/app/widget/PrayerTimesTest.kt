package id.waktushalat.app.widget

import org.junit.Assert.assertEquals
import org.junit.Test

class PrayerTimesTest {
    @Test
    fun jakartaScheduleMatchesWebCalculation() {
        val schedule = PrayerTimes.calculate(
            year = 2026,
            month = 12,
            day = 27,
            city = CityData.get("Jakarta")
        )

        assertEquals("04:05", schedule.imsak)
        assertEquals("04:16", schedule.subuh)
        assertEquals("05:36", schedule.terbit)
        assertEquals("06:05", schedule.dhuha)
        assertEquals("11:57", schedule.dzuhur)
        assertEquals("15:23", schedule.ashar)
        assertEquals("18:12", schedule.maghrib)
        assertEquals("19:27", schedule.isya)
    }

    @Test
    fun rejectsInvalidCalendarAndCoordinates() {
        try {
            PrayerTimes.calculate(2027, 2, 29, CityData.get("Jakarta"))
            throw AssertionError("Invalid date should fail")
        } catch (_: IllegalArgumentException) {
        }

        try {
            PrayerTimes.calculate(
                2026,
                12,
                27,
                City("Invalid", -91.0, 106.8271, 7)
            )
            throw AssertionError("Invalid coordinates should fail")
        } catch (_: IllegalArgumentException) {
        }
    }
}
