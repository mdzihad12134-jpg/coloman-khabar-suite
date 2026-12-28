package bd.colomankhabar.live

import android.annotation.SuppressLint
import android.os.Bundle
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebViewClient
import androidx.appcompat.app.AppCompatActivity
import bd.colomankhabar.live.databinding.ActivityStudioWebBinding

class StudioWebActivity : AppCompatActivity() {

    private lateinit var binding: ActivityStudioWebBinding

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityStudioWebBinding.inflate(layoutInflater)
        setContentView(binding.root)

        val store = StreamSettingsStore(this)
        binding.btnWebBack.setOnClickListener {
            if (binding.studioWebView.canGoBack()) binding.studioWebView.goBack() else finish()
        }

        binding.studioWebView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            cacheMode = WebSettings.LOAD_DEFAULT
            mediaPlaybackRequiresUserGesture = false
        }
        binding.studioWebView.webViewClient = WebViewClient()
        binding.studioWebView.webChromeClient = WebChromeClient()
        binding.studioWebView.loadUrl("${store.studioServerUrl}/?page=studio&sub=photocard")
    }
}
