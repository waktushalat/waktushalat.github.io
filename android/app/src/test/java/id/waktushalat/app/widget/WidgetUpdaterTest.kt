package id.waktushalat.app.widget

import org.junit.Assert.assertEquals
import org.junit.Test
import java.util.Calendar
import java.util.TimeZone

class WidgetUpdaterTest {
    @Test
    fun countdownMatchesPanelRounding() {
        assertEquals(30L, WidgetUpdater.countdownSeconds(29_001L))
        assertEquals(29L, WidgetUpdater.countdownSeconds(29_000L))
        assertEquals(0L, WidgetUpdater.countdownSeconds(-500L))
    }

    @Test
    fun findsNextPrayerAndTomorrowSubuh() {
        val zone = TimeZone.getTimeZone("GMT+07:00")
        val now = Calendar.getInstance(zone).apply {
            set(2026, Calendar.DECEMBER, 27, 18, 30, 0)
            set(Calendar.MILLISECOND, 0)
        }
        val prayers = listOf(
            "Subuh" to "04:16",
            "Dzuhur" to "11:57",
            "Ashar" to "15:23",
            "Maghrib" to "18:11",
            "Isya" to "19:27"
        )

        val next = WidgetUpdater.findNextPrayer(prayers, now)
        assertEquals("Isya", next.name)
        assertEquals("19:27", next.time)

        now.set(Calendar.HOUR_OF_DAY, 20)
        val tomorrow = WidgetUpdater.findNextPrayer(prayers, now)
        assertEquals("Subuh", tomorrow.name)
        assertEquals(28, Calendar.getInstance(zone).apply {
            timeInMillis = tomorrow.targetMillis
        }.get(Calendar.DAY_OF_MONTH))
    }
}
