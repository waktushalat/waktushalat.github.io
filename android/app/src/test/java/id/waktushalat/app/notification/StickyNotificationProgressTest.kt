package id.waktushalat.app.notification

import id.waktushalat.app.widget.WidgetUpdater
import org.junit.Assert.assertEquals
import org.junit.Test
import java.util.Calendar
import java.util.TimeZone

class StickyNotificationProgressTest {
    @Test
    fun countdownRoundsPartialSecondsUpWithoutGoingNegative() {
        assertEquals(30L, StickyNotificationHelper.countdownSeconds(29_001L))
        assertEquals(29L, StickyNotificationHelper.countdownSeconds(29_000L))
        assertEquals(0L, StickyNotificationHelper.countdownSeconds(-500L))
    }

    @Test
    fun refreshesBarBeforePrayerThenSchedulesExactPrayerTrigger() {
        val now = 1_800_000_000_000L
        val prayer = now + 4 * 3600_000L

        val (barTrigger, barExact) = StickyNotificationHelper.calculateRefreshTiming(
            now,
            prayer + 1_000L,
            3 * 3600_000L
        )
        assertEquals(now + 300_000L, barTrigger)
        assertEquals(false, barExact)

        val (prayerTrigger, prayerExact) = StickyNotificationHelper.calculateRefreshTiming(
            prayer - 4_000L,
            prayer + 1_000L,
            30 * 60_000L
        )
        assertEquals(prayer + 1_000L, prayerTrigger)
        assertEquals(true, prayerExact)
    }

    @Test
    fun calculatesExactProgressWithinDayAndAcrossMidnight() {
        val zone = TimeZone.getTimeZone("GMT+07:00")
        val prayers = listOf(
            "Subuh" to "04:00",
            "Dzuhur" to "12:00",
            "Ashar" to "15:00",
            "Maghrib" to "18:00",
            "Isya" to "19:00"
        )

        // Exactly at the next prayer must stay clamped at 100%.
        val at1500 = Calendar.getInstance(zone).apply {
            set(2026, Calendar.DECEMBER, 29, 15, 0, 0)
            set(Calendar.MILLISECOND, 0)
        }
        val nextAsharExact = WidgetUpdater.NextPrayer("Ashar", "15:00", at1500.timeInMillis)
        val (pct100AtAshar, _) = StickyNotificationHelper.calculateProgress(prayers, nextAsharExact, at1500)
        assertEquals(100, pct100AtAshar)

        // Exact start of Dzuhur->Ashar (12:00) = 0%
        val atDzuhur = Calendar.getInstance(zone).apply {
            set(2026, Calendar.DECEMBER, 29, 12, 0, 0)
            set(Calendar.MILLISECOND, 0)
        }
        val nextAshar = WidgetUpdater.findNextPrayer(prayers, atDzuhur)
        val (pct0, total3h) = StickyNotificationHelper.calculateProgress(prayers, nextAshar, atDzuhur)
        assertEquals(0, pct0)
        assertEquals(3 * 3600_000L, total3h)

        // Halfway between Dzuhur (12:00) and Ashar (15:00) at 13:30 = 50%
        val at1330 = Calendar.getInstance(zone).apply {
            set(2026, Calendar.DECEMBER, 29, 13, 30, 0)
            set(Calendar.MILLISECOND, 0)
        }
        val (pct50, _) = StickyNotificationHelper.calculateProgress(prayers, nextAshar, at1330)
        assertEquals(50, pct50)

        // Across midnight: Isya 19:00 -> Subuh 04:00 (9h), at 23:30 = 50%
        val at2330 = Calendar.getInstance(zone).apply {
            set(2026, Calendar.DECEMBER, 29, 23, 30, 0)
            set(Calendar.MILLISECOND, 0)
        }
        val nextSubuh = WidgetUpdater.findNextPrayer(prayers, at2330)
        val (pctNight50, total9h) = StickyNotificationHelper.calculateProgress(prayers, nextSubuh, at2330)
        assertEquals(50, pctNight50)
        assertEquals(9 * 3600_000L, total9h)

        // Before Subuh: previous Isya is yesterday and Subuh is today.
        val at0230 = Calendar.getInstance(zone).apply {
            set(2026, Calendar.DECEMBER, 30, 2, 30, 0)
            set(Calendar.MILLISECOND, 0)
        }
        val nextSubuhToday = WidgetUpdater.findNextPrayer(prayers, at0230)
        val (pctBeforeSubuh, _) = StickyNotificationHelper.calculateProgress(
            prayers,
            nextSubuhToday,
            at0230,
            "19:00"
        )
        assertEquals(83, pctBeforeSubuh)
    }
}
