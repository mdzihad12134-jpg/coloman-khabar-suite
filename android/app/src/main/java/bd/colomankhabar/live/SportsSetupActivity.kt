package bd.colomankhabar.live

import android.content.Intent
import android.os.Bundle
import android.widget.ArrayAdapter
import androidx.appcompat.app.AppCompatActivity
import bd.colomankhabar.live.databinding.ActivitySportsSetupBinding

class SportsSetupActivity : AppCompatActivity() {

    private lateinit var binding: ActivitySportsSetupBinding

    private val colorNames = listOf("লাল (Red)", "নীল (Blue)", "সবুজ (Green)", "হলুদ (Gold)", "বেগুনি (Purple)", "কমলা (Orange)", "কালো (Black)")
    private val colorHexes = listOf("#E11D2E", "#2563EB", "#16A34A", "#F59E0B", "#7C3AED", "#EA580C", "#111827")

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivitySportsSetupBinding.inflate(layoutInflater)
        setContentView(binding.root)

        val adapter = ArrayAdapter(this, android.R.layout.simple_spinner_dropdown_item, colorNames)
        binding.spHomeColor.adapter = adapter
        binding.spAwayColor.adapter = adapter
        binding.spHomeColor.setSelection(0)
        binding.spAwayColor.setSelection(1)

        binding.btnBack.setOnClickListener { finish() }

        binding.btnStartSportsCam.setOnClickListener {
            val sport = when {
                binding.rbCricket.isChecked -> "cricket"
                binding.rbBadminton.isChecked -> "badminton"
                binding.rbVolleyball.isChecked -> "volleyball"
                else -> "football"
            }
            val homeName = binding.etHomeTeam.text.toString().trim().ifEmpty { "দল ১" }
            val awayName = binding.etAwayTeam.text.toString().trim().ifEmpty { "দল ২" }
            val homeColor = colorHexes[binding.spHomeColor.selectedItemPosition]
            val awayColor = colorHexes[binding.spAwayColor.selectedItemPosition]

            startActivity(Intent(this, LiveCameraActivity::class.java).apply {
                putExtra("mode", "sports")
                putExtra("sport", sport)
                putExtra("homeName", homeName)
                putExtra("awayName", awayName)
                putExtra("homeColor", homeColor)
                putExtra("awayColor", awayColor)
            })
        }
    }
}
