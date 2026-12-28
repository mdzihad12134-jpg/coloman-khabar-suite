package bd.colomankhabar.live

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Bundle
import android.widget.ArrayAdapter
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.Spinner
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import bd.colomankhabar.live.databinding.ActivityMainBinding

class MainActivity : AppCompatActivity() {

    private lateinit var binding: ActivityMainBinding
    private lateinit var store: StreamSettingsStore

    private val requiredPermissions = arrayOf(
        Manifest.permission.CAMERA,
        Manifest.permission.RECORD_AUDIO
    )

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)
        store = StreamSettingsStore(this)

        binding.cardNewsLive.setOnClickListener {
            ensureCameraPermissions {
                startActivity(Intent(this, LiveCameraActivity::class.java).apply {
                    putExtra("mode", "news")
                })
            }
        }

        binding.cardSportsLive.setOnClickListener {
            ensureCameraPermissions {
                startActivity(Intent(this, SportsSetupActivity::class.java))
            }
        }

        binding.cardStreamSetup.setOnClickListener {
            showStreamKeyDialog()
        }

        binding.cardWebStudio.setOnClickListener {
            startActivity(Intent(this, StudioWebActivity::class.java))
        }
    }

    override fun onResume() {
        super.onResume()
        val ready = when {
            store.getTargetRtmpUrl() != null -> "লাইভের জন্য প্রস্তুত (${store.activeDestination.uppercase()} • ${store.quality})"
            else -> "লাইভ শুরু করার আগে Facebook / YouTube Key সেভ করুন"
        }
        binding.tvStatusNote.text = ready
    }

    private fun ensureCameraPermissions(onGranted: () -> Unit) {
        val missing = requiredPermissions.filter {
            ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED
        }
        if (missing.isEmpty()) {
            onGranted()
        } else {
            ActivityCompat.requestPermissions(this, missing.toTypedArray(), 101)
            Toast.makeText(this, "ক্যামেরা ও মাইক্রোফোন অনুমতি দিন", Toast.LENGTH_SHORT).show()
        }
    }

    private fun showStreamKeyDialog() {
        val layout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(50, 32, 50, 10)
        }

        val spDest = Spinner(this).apply {
            adapter = ArrayAdapter(
                this@MainActivity,
                android.R.layout.simple_spinner_dropdown_item,
                listOf("Facebook Live (RTMPS)", "YouTube Live", "Custom RTMP")
            )
            setSelection(
                when (store.activeDestination) {
                    "youtube" -> 1
                    "custom" -> 2
                    else -> 0
                }
            )
        }

        val spQual = Spinner(this).apply {
            adapter = ArrayAdapter(
                this@MainActivity,
                android.R.layout.simple_spinner_dropdown_item,
                listOf("480p (কম নেট / 4G)", "720p HD (রেকমেন্ডেড)", "1080p Full HD")
            )
            setSelection(
                when (store.quality) {
                    "480p" -> 0
                    "1080p" -> 2
                    else -> 1
                }
            )
        }

        val etFb = EditText(this).apply {
            hint = "Facebook Stream Key (FB-...)"
            setText(store.fbStreamKey)
        }
        val etYt = EditText(this).apply {
            hint = "YouTube Stream Key"
            setText(store.ytStreamKey)
        }
        val etCustom = EditText(this).apply {
            hint = "Custom RTMP URL (rtmp://...)"
            setText(store.customRtmpUrl)
        }
        val etStudio = EditText(this).apply {
            hint = "ফটোকার্ড/স্কোরার সার্ভার URL"
            setText(store.studioServerUrl)
        }

        layout.addView(TextView(this).apply { text = "কোন প্ল্যাটফর্মে লাইভ দেবেন?" })
        layout.addView(spDest)
        layout.addView(TextView(this).apply { text = "ভিডিও কোয়ালিটি" })
        layout.addView(spQual)
        layout.addView(etFb)
        layout.addView(etYt)
        layout.addView(etCustom)
        layout.addView(etStudio)

        AlertDialog.Builder(this)
            .setTitle("Facebook / YouTube লাইভ সেটআপ")
            .setView(layout)
            .setPositiveButton("সেভ করুন") { _, _ ->
                store.activeDestination = when (spDest.selectedItemPosition) {
                    1 -> "youtube"
                    2 -> "custom"
                    else -> "facebook"
                }
                store.quality = when (spQual.selectedItemPosition) {
                    0 -> "480p"
                    2 -> "1080p"
                    else -> "720p"
                }
                store.fbStreamKey = etFb.text.toString()
                store.ytStreamKey = etYt.text.toString()
                store.customRtmpUrl = etCustom.text.toString()
                store.studioServerUrl = etStudio.text.toString()
                Toast.makeText(this, "লাইভ সেটিংস সেভ হয়েছে!", Toast.LENGTH_SHORT).show()
                onResume()
            }
            .setNegativeButton("বাতিল", null)
            .show()
    }
}
