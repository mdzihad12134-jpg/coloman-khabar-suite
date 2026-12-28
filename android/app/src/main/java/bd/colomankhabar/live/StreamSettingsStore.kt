package bd.colomankhabar.live

import android.content.Context

class StreamSettingsStore(context: Context) {
    private val prefs = context.getSharedPreferences("coloman_khabar_prefs", Context.MODE_PRIVATE)

    var fbStreamKey: String
        get() = prefs.getString("fb_key", "") ?: ""
        set(value) = prefs.edit().putString("fb_key", value.trim()).apply()

    var ytStreamKey: String
        get() = prefs.getString("yt_key", "") ?: ""
        set(value) = prefs.edit().putString("yt_key", value.trim()).apply()

    var customRtmpUrl: String
        get() = prefs.getString("custom_rtmp", "") ?: ""
        set(value) = prefs.edit().putString("custom_rtmp", value.trim()).apply()

    // "facebook" | "youtube" | "custom"
    var activeDestination: String
        get() = prefs.getString("dest", "facebook") ?: "facebook"
        set(value) = prefs.edit().putString("dest", value).apply()

    // "480p" | "720p" | "1080p"
    var quality: String
        get() = prefs.getString("quality", "720p") ?: "720p"
        set(value) = prefs.edit().putString("quality", value).apply()

    var reporterName: String
        get() = prefs.getString("reporter", "সন্দ্বীপ প্রতিনিধি") ?: "সন্দ্বীপ প্রতিনিধি"
        set(value) = prefs.edit().putString("reporter", value.trim()).apply()

    var studioServerUrl: String
        get() = prefs.getString("studio_url", "http://192.168.0.102:4170") ?: "http://192.168.0.102:4170"
        set(value) = prefs.edit().putString("studio_url", value.trim()).apply()

    fun getTargetRtmpUrl(): String? {
        return when (activeDestination) {
            "youtube" -> if (ytStreamKey.isNotBlank()) "rtmp://a.rtmp.youtube.com/live2/$ytStreamKey" else null
            "custom" -> if (customRtmpUrl.startsWith("rtmp")) customRtmpUrl else null
            else -> if (fbStreamKey.isNotBlank()) "rtmps://live-api-s.facebook.com:443/rtmp/$fbStreamKey" else null
        }
    }

    fun getResolutionAndBitrate(): Triple<Int, Int, Int> {
        return when (quality) {
            "480p" -> Triple(854, 480, 1000 * 1024)
            "1080p" -> Triple(1920, 1080, 3500 * 1024)
            else -> Triple(1280, 720, 2200 * 1024)
        }
    }
}
