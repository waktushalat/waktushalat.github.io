package id.waktushalat.app.widget

data class City(val name: String, val latitude: Double, val longitude: Double, val offset: Int)

object CityData {
    val cities = mapOf(
        "Jakarta" to City("Jakarta", -6.1753, 106.8271, 7),
        "Cilacap" to City("Cilacap", -7.7279, 109.0090, 7),
        "Banda Aceh" to City("Banda Aceh", 5.5483, 95.3238, 7),
        "Makassar" to City("Makassar", -5.1477, 119.4327, 8),
        "Jayapura" to City("Jayapura", -2.5337, 140.7181, 9),
        "Bandung" to City("Bandung", -6.9175, 107.6191, 7),
        "Semarang" to City("Semarang", -6.9667, 110.4167, 7),
        "Surabaya" to City("Surabaya", -7.2575, 112.7521, 7),
        "Yogyakarta" to City("Yogyakarta", -7.7956, 110.3695, 7),
        "Malang" to City("Malang", -7.9826, 112.6308, 7),
        "Medan" to City("Medan", 3.5952, 98.6722, 7),
        "Padang" to City("Padang", -0.9471, 100.4172, 7),
        "Pekanbaru" to City("Pekanbaru", 0.5071, 101.4478, 7),
        "Palembang" to City("Palembang", -2.9761, 104.7754, 7),
        "Bengkulu" to City("Bengkulu", -3.7928, 102.2608, 7),
        "Bandar Lampung" to City("Bandar Lampung", -5.45, 105.2667, 7),
        "Denpasar" to City("Denpasar", -8.65, 115.2167, 8),
        "Mataram" to City("Mataram", -8.5833, 116.1167, 8),
        "Kupang" to City("Kupang", -10.1772, 123.6070, 8),
        "Pontianak" to City("Pontianak", -0.0263, 109.3425, 7),
        "Banjarmasin" to City("Banjarmasin", -3.3194, 114.5908, 8),
        "Samarinda" to City("Samarinda", -0.5022, 117.1536, 8),
        "Balikpapan" to City("Balikpapan", -1.2675, 116.8289, 8),
        "Manado" to City("Manado", 1.4748, 124.8421, 8),
        "Ambon" to City("Ambon", -3.6954, 128.1814, 9),
        "Sorong" to City("Sorong", -0.8833, 131.25, 9)
    )

    fun get(name: String?): City = cities[name] ?: cities.getValue("Jakarta")
}
