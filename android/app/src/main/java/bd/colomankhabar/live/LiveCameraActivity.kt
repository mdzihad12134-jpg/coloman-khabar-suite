package bd.colomankhabar.live

import android.graphics.Color
import android.os.Bundle
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.view.SurfaceHolder
import android.view.View
import android.view.WindowManager
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import bd.colomankhabar.live.databinding.ActivityLiveCameraBinding
import com.pedro.common.ConnectChecker
import com.pedro.encoder.input.gl.render.filters.ViewFilterRender
import com.pedro.library.rtmp.RtmpCamera2
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL

/**
 * Full-screen Native Android Live Camera (Journal Cam style!)
 * Streams REAL H.264 + AAC directly to Facebook (RTMPS) & YouTube (RTMP)
 * with burned-in official Coloman Khabar logo, news headline, and live sports scorebug.
 */
class LiveCameraActivity : AppCompatActivity(), SurfaceHolder.Callback, ConnectChecker {

    private lateinit var binding: ActivityLiveCameraBinding
    private lateinit var store: StreamSettingsStore
    private lateinit var rtmpCamera2: RtmpCamera2
    private var viewFilter: ViewFilterRender? = null

    private val handler = Handler(Looper.getMainLooper())
    private var isSports = false
    private var sport = "football"
    private var homeName = "পূর্ব সন্দ্বীপ"
    private var awayName = "মুছাপুর"
    private var homeColor = "#E11D2E"
    private var awayColor = "#2563EB"

    private var homeScore = 0
    private var awayScore = 0
    private var cricketWickets = 0
    private var cricketBalls = 0
    private var matchSeconds = 0
    private var clockRunning = false
    private var torchOn = false
    private var isMuted = false
    private var currentRecordFile: File? = null

    private var lastBannerExpires = 0L

    private val syncRunnable = object : Runnable {
        override fun run() {
            if (isSports && store.studioServerUrl.startsWith("http")) {
                Thread { pollRemoteScore() }.start()
            }
            handler.postDelayed(this, 1600)
        }
    }

    private val hideBannerRunnable = Runnable {
        binding.ovEventBanner.visibility = View.GONE
    }

    private val clockRunnable = object : Runnable {
        override fun run() {
            if (clockRunning && sport == "football") {
                matchSeconds += 1
                updateScorebug()
            }
            handler.postDelayed(this, 1000)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        binding = ActivityLiveCameraBinding.inflate(layoutInflater)
        setContentView(binding.root)
        store = StreamSettingsStore(this)

        isSports = intent.getStringExtra("mode") == "sports"
        sport = intent.getStringExtra("sport") ?: "football"
        homeName = intent.getStringExtra("homeName") ?: "পূর্ব সন্দ্বীপ"
        awayName = intent.getStringExtra("awayName") ?: "মুছাপুর"
        homeColor = intent.getStringExtra("homeColor") ?: "#E11D2E"
        awayColor = intent.getStringExtra("awayColor") ?: "#2563EB"

        setupOverlayContent()

        rtmpCamera2 = RtmpCamera2(binding.openGlView, this)
        rtmpCamera2.streamClient.setReTries(5)
        binding.openGlView.holder.addCallback(this)

        binding.btnCamBack.setOnClickListener { finish() }
        binding.btnSwitchCam.setOnClickListener { rtmpCamera2.switchCamera() }
        binding.btnTorch.setOnClickListener { toggleTorch() }
        binding.btnMute.setOnClickListener { toggleMute() }
        binding.btnLiveShutter.setOnClickListener { toggleLiveStream() }
        binding.btnRecord.setOnClickListener { toggleLocalRecord() }
        binding.btnEditText.setOnClickListener { showHeadlineDialog() }
        binding.btnScoreAction.setOnClickListener { showQuickScoreDialog() }
        binding.btnReplayAction.setOnClickListener { flashBanner("◀◀ REPLAY", "#FACC15", "#090B10") }

        handler.postDelayed(clockRunnable, 1000)
        handler.postDelayed(syncRunnable, 1600)
    }

    private fun pollRemoteScore() {
        runCatching {
            val url = URL("${store.studioServerUrl.trimEnd('/')}/api/state")
            val conn = (url.openConnection() as HttpURLConnection).apply {
                connectTimeout = 900
                readTimeout = 900
                requestMethod = "GET"
            }
            if (conn.responseCode == 200) {
                val body = conn.inputStream.bufferedReader().use { it.readText() }
                val st = JSONObject(body).optJSONObject("state") ?: return
                val matches = st.optJSONObject("matches")
                val m = matches?.optJSONObject(sport)
                val banner = st.optJSONObject("overlayBanner")
                runOnUiThread {
                    if (m != null) {
                        val home = m.optJSONObject("home")
                        val away = m.optJSONObject("away")
                        if (sport == "cricket" && home != null) {
                            homeName = home.optString("short", homeName)
                            homeScore = home.optInt("runs", homeScore)
                            cricketWickets = home.optInt("wickets", cricketWickets)
                            cricketBalls = home.optInt("balls", cricketBalls)
                            homeColor = home.optString("color", homeColor)
                        } else if (home != null && away != null) {
                            homeName = home.optString("short", homeName)
                            awayName = away.optString("short", awayName)
                            homeScore = home.optInt("score", home.optInt("points", homeScore))
                            awayScore = away.optInt("score", away.optInt("points", awayScore))
                            homeColor = home.optString("color", homeColor)
                            awayColor = away.optString("color", awayColor)
                            if (sport == "football") matchSeconds = m.optInt("seconds", matchSeconds)
                        }
                        binding.ovHomeName.text = homeName
                        if (sport != "cricket") binding.ovAwayName.text = awayName
                        runCatching {
                            binding.ovHomeStripe.setBackgroundColor(Color.parseColor(homeColor))
                            binding.ovAwayStripe.setBackgroundColor(Color.parseColor(awayColor))
                        }
                        updateScorebug()
                    }
                    if (banner != null) {
                        val exp = banner.optLong("expiresAt", 0L)
                        if (exp > System.currentTimeMillis() && exp != lastBannerExpires) {
                            lastBannerExpires = exp
                            val bType = banner.optString("type", "goal")
                            val bg = when (bType) {
                                "six" -> "#F59E0B"
                                "four" -> "#2563EB"
                                "wicket", "red" -> "#DC2626"
                                "yellow", "replay" -> "#FACC15"
                                else -> homeColor
                            }
                            val fg = if (bType in listOf("six", "yellow", "replay")) "#090B10" else "#FFFFFF"
                            flashBanner(banner.optString("title", "LIVE"), bg, fg)
                        }
                    }
                }
            }
            conn.disconnect()
        }
    }

    private fun setupOverlayContent() {
        binding.ovReporter.text = store.reporterName
        if (isSports) {
            binding.ovScorebug.visibility = View.VISIBLE
            binding.ovNewsBand.visibility = View.GONE
            binding.btnScoreAction.visibility = View.VISIBLE
            binding.btnReplayAction.visibility = View.VISIBLE
            binding.ovHomeName.text = homeName
            binding.ovAwayName.text = awayName
            runCatching {
                binding.ovHomeStripe.setBackgroundColor(Color.parseColor(homeColor))
                binding.ovAwayStripe.setBackgroundColor(Color.parseColor(awayColor))
            }
            updateScorebug()
        } else {
            binding.ovScorebug.visibility = View.GONE
            binding.ovNewsBand.visibility = View.VISIBLE
            binding.btnScoreAction.visibility = View.GONE
            binding.btnReplayAction.visibility = View.GONE
        }
        // Keep view measured for ViewFilterRender without double-drawing under buttons
        binding.streamOverlayContainer.visibility = View.INVISIBLE
    }

    private fun updateScorebug() {
        if (sport == "cricket") {
            val ov = "${cricketBalls / 6}.${cricketBalls % 6}"
            binding.ovScoreText.text = "$homeScore/$cricketWickets"
            binding.ovClock.text = ov
            binding.ovAwayName.text = "$ov ওভার"
        } else {
            binding.ovScoreText.text = "$homeScore - $awayScore"
            val m = matchSeconds / 60
            val s = matchSeconds % 60
            binding.ovClock.text = String.format("%02d:%02d", m, s)
        }
    }

    private fun flashBanner(text: String, bgHex: String, textHex: String = "#FFFFFF") {
        binding.ovEventBanner.text = text
        binding.ovEventBanner.setBackgroundColor(Color.parseColor(bgHex))
        binding.ovEventBanner.setTextColor(Color.parseColor(textHex))
        binding.ovEventBanner.visibility = View.VISIBLE
        handler.removeCallbacks(hideBannerRunnable)
        handler.postDelayed(hideBannerRunnable, 3200)
    }

    override fun surfaceCreated(holder: SurfaceHolder) {}

    override fun surfaceChanged(holder: SurfaceHolder, format: Int, width: Int, height: Int) {
        if (!rtmpCamera2.isOnPreview) {
            val (w, h, bitrate) = store.getResolutionAndBitrate()
            rtmpCamera2.prepareAudio(128 * 1024, 44100, true)
            rtmpCamera2.prepareVideo(w, h, 30, bitrate, 2, 0)
            rtmpCamera2.startPreview()
            applyViewOverlay()
        }
    }

    override fun surfaceDestroyed(holder: SurfaceHolder) {
        if (rtmpCamera2.isRecording) rtmpCamera2.stopRecord()
        if (rtmpCamera2.isStreaming) rtmpCamera2.stopStream()
        if (rtmpCamera2.isOnPreview) rtmpCamera2.stopPreview()
    }

    private fun applyViewOverlay() {
        runCatching {
            val size = rtmpCamera2.glInterface.encoderSize
            if (size.x > 0 && size.y > 0) {
                val wSpec = View.MeasureSpec.makeMeasureSpec(size.x, View.MeasureSpec.EXACTLY)
                val hSpec = View.MeasureSpec.makeMeasureSpec(size.y, View.MeasureSpec.EXACTLY)
                binding.streamOverlayContainer.measure(wSpec, hSpec)
                binding.streamOverlayContainer.layout(0, 0, size.x, size.y)
            }
            val filter = ViewFilterRender()
            filter.view = binding.streamOverlayContainer
            filter.setScale(100f, 100f)
            viewFilter = filter
            rtmpCamera2.glInterface.setFilter(filter)
        }
    }

    private fun toggleLiveStream() {
        if (rtmpCamera2.isStreaming) {
            rtmpCamera2.stopStream()
            binding.btnLiveShutter.text = "LIVE"
            binding.tvStreamStatus.text = "লাইভ বন্ধ হয়েছে"
            Toast.makeText(this, "লাইভ বন্ধ করা হয়েছে", Toast.LENGTH_SHORT).show()
            return
        }
        val url = store.getTargetRtmpUrl()
        if (url == null) {
            Toast.makeText(this, "হোম স্ক্রিন থেকে Facebook/YouTube Stream Key দিন", Toast.LENGTH_LONG).show()
            return
        }
        if (!rtmpCamera2.isRecording) {
            val (w, h, bitrate) = store.getResolutionAndBitrate()
            rtmpCamera2.prepareAudio(128 * 1024, 44100, true)
            rtmpCamera2.prepareVideo(w, h, 30, bitrate, 2, 0)
        }
        binding.tvStreamStatus.text = "সংযুক্ত হচ্ছে..."
        rtmpCamera2.startStream(url)
    }

    private fun toggleLocalRecord() {
        if (rtmpCamera2.isRecording) {
            rtmpCamera2.stopRecord()
            binding.btnRecord.text = "⏺️ REC"
            Toast.makeText(this, "ভিডিও সেভ হয়েছে: ${currentRecordFile?.name}", Toast.LENGTH_LONG).show()
            return
        }
        val dir = getExternalFilesDir(Environment.DIRECTORY_MOVIES) ?: filesDir
        val file = File(dir, "ColomanKhabar_${System.currentTimeMillis()}.mp4")
        currentRecordFile = file
        rtmpCamera2.startRecord(file.absolutePath)
        binding.btnRecord.text = "⏹️ STOP"
        Toast.makeText(this, "লোকাল রেকর্ডিং শুরু!", Toast.LENGTH_SHORT).show()
    }

    private fun toggleTorch() {
        runCatching {
            if (torchOn) rtmpCamera2.disableLantern() else rtmpCamera2.enableLantern()
            torchOn = !torchOn
        }
    }

    private fun toggleMute() {
        if (isMuted) {
            rtmpCamera2.enableAudio()
            binding.btnMute.text = "🎤"
        } else {
            rtmpCamera2.disableAudio()
            binding.btnMute.text = "🔇"
        }
        isMuted = !isMuted
    }

    private fun showHeadlineDialog() {
        val layout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(48, 24, 48, 8)
        }
        val etHead = EditText(this).apply {
            hint = "ব্রেকিং শিরোনাম লিখুন"
            setText(binding.ovHeadline.text)
        }
        val etRep = EditText(this).apply {
            hint = "রিপোর্টার ও লোকেশন"
            setText(binding.ovReporter.text)
        }
        layout.addView(etHead)
        layout.addView(etRep)
        AlertDialog.Builder(this)
            .setTitle("শিরোনাম ও রিপোর্টার")
            .setView(layout)
            .setPositiveButton("পর্দায় দেখান") { _, _ ->
                binding.ovHeadline.text = etHead.text.toString()
                binding.ovReporter.text = etRep.text.toString()
                store.reporterName = etRep.text.toString()
                binding.ovNewsBand.visibility = View.VISIBLE
            }
            .setNegativeButton("বাতিল", null)
            .show()
    }

    private fun showQuickScoreDialog() {
        val items = if (sport == "cricket") {
            arrayOf("+1 রান", "+2 রান", "চার! (4)", "ছক্কা! (6)", "উইকেট! (W)", "রিসেট স্কোর")
        } else {
            arrayOf("$homeName +১", "$awayName +১", "ঘড়ি চালু / থামান", "হলুদ কার্ড", "লাল কার্ড", "রিসেট স্কোর")
        }
        AlertDialog.Builder(this)
            .setTitle("দ্রুত স্কোর আপডেট")
            .setItems(items) { _, which ->
                if (sport == "cricket") {
                    when (which) {
                        0 -> { homeScore += 1; cricketBalls += 1 }
                        1 -> { homeScore += 2; cricketBalls += 1 }
                        2 -> { homeScore += 4; cricketBalls += 1; flashBanner("চার! FOUR", "#2563EB") }
                        3 -> { homeScore += 6; cricketBalls += 1; flashBanner("ছক্কা! SIX", "#F59E0B", "#090B10") }
                        4 -> { cricketWickets += 1; cricketBalls += 1; flashBanner("OUT! উইকেট", "#DC2626") }
                        5 -> { homeScore = 0; cricketWickets = 0; cricketBalls = 0 }
                    }
                } else {
                    when (which) {
                        0 -> { homeScore += 1; flashBanner("GOAL! $homeName", homeColor) }
                        1 -> { awayScore += 1; flashBanner("GOAL! $awayName", awayColor) }
                        2 -> { clockRunning = !clockRunning }
                        3 -> flashBanner("হলুদ কার্ড", "#FACC15", "#090B10")
                        4 -> flashBanner("লাল কার্ড!", "#DC2626")
                        5 -> { homeScore = 0; awayScore = 0; matchSeconds = 0; clockRunning = false }
                    }
                }
                updateScorebug()
            }
            .show()
    }

    override fun onConnectionStarted(url: String) {
        runOnUiThread { binding.tvStreamStatus.text = "সংযুক্ত হচ্ছে..." }
    }

    override fun onConnectionSuccess() {
        runOnUiThread {
            binding.btnLiveShutter.text = "থামান"
            binding.tvStreamStatus.text = "🔴 LIVE (${store.activeDestination.uppercase()})"
            Toast.makeText(this, "সরাসরি লাইভ চালু হয়েছে!", Toast.LENGTH_SHORT).show()
        }
    }

    override fun onNewBitrate(bitrate: Long) {
        runOnUiThread {
            if (rtmpCamera2.isStreaming) {
                binding.tvStreamStatus.text = "🔴 LIVE • ${bitrate / 1000} kbps"
            }
        }
    }

    override fun onConnectionFailed(reason: String) {
        runOnUiThread {
            rtmpCamera2.stopStream()
            binding.btnLiveShutter.text = "LIVE"
            binding.tvStreamStatus.text = "সংযোগ ব্যর্থ"
            Toast.makeText(this, "ব্যর্থ: $reason", Toast.LENGTH_LONG).show()
        }
    }

    override fun onDisconnect() {
        runOnUiThread {
            binding.btnLiveShutter.text = "LIVE"
            binding.tvStreamStatus.text = "বিচ্ছিন্ন"
        }
    }

    override fun onAuthError() {
        runOnUiThread { Toast.makeText(this, "Stream Key সঠিক নয়!", Toast.LENGTH_LONG).show() }
    }

    override fun onAuthSuccess() {}

    override fun onDestroy() {
        handler.removeCallbacksAndMessages(null)
        super.onDestroy()
    }
}
