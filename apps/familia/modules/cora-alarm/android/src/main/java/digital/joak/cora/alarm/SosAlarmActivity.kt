package digital.joak.cora.alarm

import android.app.Activity
import android.app.KeyguardManager
import android.graphics.BitmapFactory
import android.graphics.Color
import android.graphics.Outline
import android.graphics.Typeface
import android.media.AudioAttributes
import android.media.Ringtone
import android.media.RingtoneManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.View
import android.view.ViewOutlineProvider
import android.view.WindowManager
import android.widget.Button
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView

/**
 * Pantalla roja del SOS sobre la pantalla de bloqueo. Suena como una alarma durante 60 s como
 * máximo. «Ver la alerta» pide desbloquear y abre CORA; «Silenciar» corta el sonido.
 * No muestra nada más que el texto del aviso: el mapa y los datos exigen desbloquear.
 */
class SosAlarmActivity : Activity() {
  private var ringtone: Ringtone? = null
  private val handler = Handler(Looper.getMainLooper())
  private var alertId = ""

  companion object {
    @Volatile private var current: SosAlarmActivity? = null

    /** Otro familiar ya atiende la alerta: se cierra la pantalla roja de esa alerta. */
    fun closeIfShowing(alertId: String) {
      val a = current ?: return
      if (a.alertId != alertId) return
      a.runOnUiThread {
        a.stopSound()
        a.finish()
      }
    }
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O_MR1) {
      @Suppress("DEPRECATION")
      window.addFlags(
        WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON,
      )
    }
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    alertId = intent.getStringExtra(SosAlarm.EXTRA_ALERT) ?: ""
    current = this
    val title = intent.getStringExtra(SosAlarm.EXTRA_TITLE) ?: "🆘 SOS en CORA"
    val body = intent.getStringExtra(SosAlarm.EXTRA_BODY) ?: ""
    val personId = intent.getStringExtra(SosAlarm.EXTRA_PERSON)
    setContentView(layout(title, body, alertId, personId))
    startSound()
  }

  private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()

  private fun layout(title: String, body: String, alertId: String, personId: String?): LinearLayout {
    val root = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER
      setBackgroundColor(Color.parseColor("#D93A3A"))
      setPadding(dp(28), dp(48), dp(28), dp(48))
    }
    // Foto de la persona (si la app la tiene guardada): se reconoce de un vistazo.
    val photo = try {
      SosAlarm.avatarFile(this, personId)?.takeIf { it.exists() }?.let { BitmapFactory.decodeFile(it.path) }
    } catch (_: Exception) {
      null
    }
    if (photo != null) {
      root.addView(ImageView(this).apply {
        setImageBitmap(photo)
        scaleType = ImageView.ScaleType.CENTER_CROP
        contentDescription = "Foto"
        outlineProvider = object : ViewOutlineProvider() {
          override fun getOutline(view: View, outline: Outline) = outline.setOval(0, 0, view.width, view.height)
        }
        clipToOutline = true
      }, LinearLayout.LayoutParams(dp(140), dp(140)).apply { bottomMargin = dp(8) })
    }
    root.addView(TextView(this).apply {
      text = "SOS"
      setTextColor(Color.WHITE)
      textSize = if (photo != null) 48f else 72f
      typeface = Typeface.DEFAULT_BOLD
      gravity = Gravity.CENTER
    })
    root.addView(TextView(this).apply {
      text = title.removePrefix("🆘").trim()
      setTextColor(Color.WHITE)
      textSize = 30f
      typeface = Typeface.DEFAULT_BOLD
      gravity = Gravity.CENTER
      setPadding(0, dp(12), 0, dp(8))
    })
    root.addView(TextView(this).apply {
      text = body
      setTextColor(Color.WHITE)
      textSize = 20f
      gravity = Gravity.CENTER
      setPadding(0, 0, 0, dp(36))
    })
    val params = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(72)).apply {
      topMargin = dp(12)
    }
    root.addView(Button(this).apply {
      text = "Ver la alerta"
      textSize = 22f
      isAllCaps = false
      setTextColor(Color.parseColor("#D93A3A"))
      setBackgroundColor(Color.WHITE)
      setOnClickListener { openApp(alertId) }
    }, params)
    root.addView(Button(this).apply {
      text = "Silenciar"
      textSize = 20f
      isAllCaps = false
      setTextColor(Color.WHITE)
      setBackgroundColor(Color.parseColor("#A82424"))
      setOnClickListener {
        stopSound()
        finish()
      }
    }, params)
    return root
  }

  private fun startSound() {
    try {
      val uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
        ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
      ringtone = RingtoneManager.getRingtone(this, uri)?.apply {
        audioAttributes = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) isLooping = true
        play()
      }
      handler.postDelayed({ stopSound() }, 60_000)
    } catch (_: Exception) {
      // Sin sonido: la notificación ya sonó con el canal de alarma.
    }
  }

  private fun stopSound() {
    handler.removeCallbacksAndMessages(null)
    ringtone?.stop()
    ringtone = null
  }

  private fun openApp(alertId: String) {
    stopSound()
    val launch = {
      SosAlarm.openAppIntent(this)?.let { startActivity(it) }
      if (alertId.isNotEmpty()) SosAlarm.dismiss(this, alertId)
      finish()
    }
    val km = getSystemService(KeyguardManager::class.java)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && km.isKeyguardLocked) {
      km.requestDismissKeyguard(this, object : KeyguardManager.KeyguardDismissCallback() {
        override fun onDismissSucceeded() = launch()
      })
    } else {
      launch()
    }
  }

  override fun onDestroy() {
    if (current === this) current = null
    stopSound()
    super.onDestroy()
  }
}
