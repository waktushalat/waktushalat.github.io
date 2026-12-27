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

        assertEquals("04:06", schedule.imsak)
        assertEquals("04:16", schedule.subuh)
        assertEquals("05:36", schedule.terbit)
        assertEquals("06:05", schedule.dhuha)
        assertEquals("11:57", schedule.dzuhur)
        assertEquals("15:23", schedule.ashar)
        assertEquals("18:11", schedule.maghrib)
        assertEquals("19:27", schedule.isya)
    }
}
