package digital.joak.cora.alarm

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.MediaPlayer
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * Pantalla grande de la medicación (mockup aprobado por JoaK el 22/12/2026), también con el móvil
 * bloqueado. Sin rojo: el rojo es solo del SOS. Suena una campanilla durante 60 s como máximo.
 */
class MedAlarmActivity : Activity() {
  private val handler = Handler(Looper.getMainLooper())
  private var player: MediaPlayer? = null
  // Volumen de alarma que tenía el móvil (se devuelve al parar); -1 = no tocado.
  private var savedVolume = -1
  private var slot = ""
  private var silenced = false
  private var familyLine: TextView? = null

  private val bold by lazy { font("Nunito_700Bold.ttf") }
  private val extra by lazy { font("Nunito_800ExtraBold.ttf") }

  companion object {
    @Volatile private var current: MedAlarmActivity? = null
    private const val INK = "#142B3A"
    private const val MUTED = "#526571"
    private const val IVORY = "#F5F2EA"
    private const val TURQUOISE = "#35B8A5"
    private const val TURQUOISE_TEXT = "#1B7A6C"
    private const val TURQUOISE_SOFT = "#E3F4F1"

    /** El servidor ya tiene la confirmación: la familia la ve. */
    fun onSent(slot: String) {
      val a = current ?: return
      a.runOnUiThread { if (a.slot == slot) a.showSent() }
    }

    /** Confirmada desde la app: se cierra la pantalla de esa toma. */
    fun closeIfShowing(slot: String) {
      val a = current ?: return
      a.runOnUiThread { if (a.slot == slot && a.familyLine == null) a.finish() }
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
    current = this
    open(intent)
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    open(intent)
    startSound()
  }

  private fun open(intent: Intent) {
    handler.removeCallbacksAndMessages(null)
    slot = intent.getStringExtra(MedAlarm.EXTRA_SLOT).orEmpty()
    familyLine = null
    silenced = false
    val items = MedAlarm.stateItems(this, slot)
    if (slot.length != 16 || items.isEmpty()) {
      finish()
      return
    }
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    setContentView(askLayout(items))
  }

  override fun onStart() {
    super.onStart()
    startSound()
  }

  override fun onStop() {
    stopSound()
    super.onStop()
  }

  override fun onDestroy() {
    if (current === this) current = null
    handler.removeCallbacksAndMessages(null)
    stopSound()
    super.onDestroy()
  }

  // --- Pantallas ---------------------------------------------------------------------------------

  private fun font(file: String): Typeface =
    try {
      Typeface.createFromAsset(assets, "cora/$file")
    } catch (_: Exception) {
      Typeface.DEFAULT_BOLD
    }

  private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()

  private fun text(s: String, size: Float, color: String = INK, face: Typeface = extra) = TextView(this).apply {
    text = s
    textSize = size
    typeface = face
    setTextColor(Color.parseColor(color))
    gravity = Gravity.CENTER
    includeFontPadding = false
  }

  private fun rounded(color: String, r: Int, stroke: String? = null) = GradientDrawable().apply {
    setColor(Color.parseColor(color))
    cornerRadius = dp(r).toFloat()
    if (stroke != null) setStroke(dp(2), Color.parseColor(stroke))
  }

  private fun column() = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }

  private fun params(w: Int, h: Int, top: Int = 0) = LinearLayout.LayoutParams(w, h).apply { topMargin = dp(top) }

  private val match = LinearLayout.LayoutParams.MATCH_PARENT
  private val wrap = LinearLayout.LayoutParams.WRAP_CONTENT

  /** Pantalla baja o letra grande: todo más junto, para que el nombre de la medicina se vea entero. */
  private val compact by lazy {
    resources.configuration.run { screenHeightDp / maxOf(1f, fontScale) < 700 }
  }

  private fun root() = column().apply {
    setBackgroundColor(Color.parseColor(IVORY))
    fitsSystemWindows = true
    setPadding(dp(20), dp(20), dp(20), dp(20))
    val brand = LinearLayout(this@MedAlarmActivity).apply { gravity = Gravity.CENTER_VERTICAL }
    try {
      assets.open("cora/simbolo.png").use { BitmapFactory.decodeStream(it) }?.let { b ->
        brand.addView(ImageView(this@MedAlarmActivity).apply { setImageBitmap(b) }, LinearLayout.LayoutParams(dp(28), dp(28)))
      }
    } catch (_: Exception) {
    }
    brand.addView(text("CORA", 20f).apply { setPadding(dp(8), 0, 0, 0) })
    if (!compact) addView(brand, params(match, wrap, 12))
  }

  private fun askLayout(items: List<MedAlarm.Item>): View {
    val root = root()
    // La hora de la toma, no la de ahora: en una repetición sigue siendo «la de las 9:00».
    val hour = slot.substring(11).removePrefix("0")
    val body = column().apply { gravity = Gravity.CENTER_HORIZONTAL }
    body.addView(text(hour, if (compact) 44f else 60f), params(match, wrap, if (compact) 0 else 12))
    body.addView(text("Es la hora de\ntu medicación", if (compact) 22f else 28f), params(match, wrap, 8))
    val card = column().apply {
      background = rounded("#FFFFFF", 28)
      elevation = dp(2).toFloat()
      val v = dp(if (items.size > 1) 8 else if (compact) 14 else 22)
      setPadding(dp(18), v, dp(18), v)
    }
    if (items.size == 1) {
      card.gravity = Gravity.CENTER_HORIZONTAL
      if (compact) card.addView(Pill(this, 28, 16), LinearLayout.LayoutParams(dp(50), dp(50)))
      else card.addView(Pill(this, 52, 34), LinearLayout.LayoutParams(dp(92), dp(92)))
      card.addView(text(items[0].name, 28f), params(match, wrap, 12))
      if (items[0].dose.isNotBlank()) card.addView(text(items[0].dose, 23f, MUTED, bold), params(match, wrap, 6))
    } else {
      items.forEachIndexed { i, it ->
        if (i > 0) {
          card.addView(View(this).apply { setBackgroundColor(Color.parseColor("#E6E1D6")) }, params(match, dp(1)))
        }
        val row = LinearLayout(this).apply {
          gravity = Gravity.CENTER_VERTICAL
          setPadding(0, dp(12), 0, dp(12))
        }
        row.addView(Pill(this, 28, 16), LinearLayout.LayoutParams(dp(50), dp(50)))
        val texts = column().apply { setPadding(dp(14), 0, 0, 0) }
        texts.addView(text(it.name, 21f).apply { gravity = Gravity.START })
        if (it.dose.isNotBlank()) {
          texts.addView(text(it.dose, 18f, MUTED, bold).apply { gravity = Gravity.START; setPadding(0, dp(3), 0, 0) })
        }
        row.addView(texts, LinearLayout.LayoutParams(0, wrap, 1f))
        card.addView(row, params(match, wrap))
      }
    }
    body.addView(card, params(match, wrap, if (compact) 12 else 20))
    // Con letra grande o muchas medicinas, la lista se desplaza y los botones quedan siempre a la vista.
    root.addView(
      ScrollView(this).apply {
        isFillViewport = true
        clipToPadding = false
        addView(body)
      },
      LinearLayout.LayoutParams(match, 0, 1f),
    )
    root.addView(button(MedAlarm.takenLabel(items.size), 28f, if (compact) 76 else 92, rounded(TURQUOISE, 22)) { taken() }, params(match, wrap, 14))
    root.addView(
      button("Recuérdamelo en 10 minutos", if (compact) 18f else 20f, if (compact) 56 else 68, rounded("#FFFFFF", 22, INK)) {
        MedAlarm.snooze(this, slot)
        finish()
      },
      params(match, wrap, 14),
    )
    return root
  }

  private fun button(label: String, size: Float, height: Int, bg: GradientDrawable, onTap: () -> Unit) =
    text(label, size).apply {
      background = bg
      minHeight = dp(height)
      setPadding(dp(12), dp(8), dp(12), dp(8))
      isClickable = true
      isFocusable = true
      setAccessibilityDelegate(object : View.AccessibilityDelegate() {
        override fun onInitializeAccessibilityNodeInfo(host: View, info: android.view.accessibility.AccessibilityNodeInfo) {
          super.onInitializeAccessibilityNodeInfo(host, info)
          info.className = android.widget.Button::class.java.name
        }
      })
      setOnClickListener { onTap() }
    }

  private fun taken() {
    silenced = true
    stopSound()
    MedAlarm.answer(this, slot)
    val root = root()
    val mid = column().apply { gravity = Gravity.CENTER }
    mid.addView(Check(this), LinearLayout.LayoutParams(dp(150), dp(150)))
    mid.addView(text("¡Muy bien!", 34f), params(match, wrap, 24))
    val at = SimpleDateFormat("H:mm", Locale.ROOT).format(Date())
    mid.addView(text("Apuntado a las $at.", 23f, MUTED, bold), params(match, wrap, 12))
    val line = text("Se lo estamos diciendo a tu familia…", 23f, MUTED, bold)
    mid.addView(line, params(match, wrap, 6))
    root.addView(mid, LinearLayout.LayoutParams(match, 0, 1f))
    root.setOnClickListener { finish() }
    familyLine = line
    setContentView(root)
    // Solo dice «ya lo sabe» si el servidor lo ha confirmado.
    handler.postDelayed({ line.text = "Se lo diremos a tu familia en cuanto se pueda." }, 15_000)
    handler.postDelayed({ finish() }, 20_000)
    MedAnswerService.start(this)
  }

  private fun showSent() {
    val line = familyLine ?: return
    handler.removeCallbacksAndMessages(null)
    line.text = "Tu familia ya lo sabe."
    handler.postDelayed({ finish() }, 5_000)
  }

  // --- Sonido --------------------------------------------------------------------------------------

  private fun startSound() {
    if (player != null || silenced || familyLine != null || isFinishing) return
    try {
      // Con el volumen de alarma muy bajo no se oiría: se sube al 60 % y al parar se devuelve.
      val am = getSystemService(AudioManager::class.java)
      val now = am.getStreamVolume(AudioManager.STREAM_ALARM)
      val min = am.getStreamMaxVolume(AudioManager.STREAM_ALARM) * 6 / 10
      if (now < min) {
        if (savedVolume < 0) savedVolume = now
        am.setStreamVolume(AudioManager.STREAM_ALARM, min, 0)
      }
    } catch (_: Exception) {
    }
    try {
      player = MediaPlayer().apply {
        setAudioAttributes(
          AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build(),
        )
        setDataSource(this@MedAlarmActivity, MedAlarm.soundUri(this@MedAlarmActivity))
        isLooping = true
        prepare()
      }
      // El aviso ya hace sonar la campanilla una vez (3 s): la pantalla sigue detrás, sin pisarla.
      handler.postDelayed({
        try {
          player?.start()
          android.util.Log.i("CoraMed", "campanilla en marcha")
        } catch (_: Exception) {
        }
      }, 3_000)
      handler.postDelayed({
        silenced = true
        stopSound()
        window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
      }, 60_000)
    } catch (e: Exception) {
      android.util.Log.w("CoraMed", "sin campanilla: ${e.message}")
    }
  }

  private fun stopSound() {
    try {
      player?.release()
    } catch (_: Exception) {
    }
    player = null
    if (savedVolume >= 0) {
      try {
        getSystemService(AudioManager::class.java).setStreamVolume(AudioManager.STREAM_ALARM, savedVolume, 0)
      } catch (_: Exception) {
      }
      savedVolume = -1
    }
  }

  // --- Dibujos -------------------------------------------------------------------------------------

  /** Pastilla sobre un fondo turquesa claro (mismos trazos que el mockup). */
  private class Pill(context: Context, private val icon: Int, private val radius: Int) : View(context) {
    private val d = resources.displayMetrics.density
    private val bg = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.parseColor(TURQUOISE_SOFT) }
    private val line = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = Color.parseColor(TURQUOISE_TEXT)
      style = Paint.Style.STROKE
      strokeWidth = icon * d * 0.08f
      strokeCap = Paint.Cap.ROUND
    }

    override fun onDraw(canvas: Canvas) {
      val w = width.toFloat()
      val h = height.toFloat()
      val r = if (radius >= 34) w / 2 else radius * d
      canvas.drawRoundRect(RectF(0f, 0f, w, h), r, r, bg)
      val len = icon * d * 1.0f
      val thick = icon * d * 0.42f
      canvas.save()
      canvas.rotate(-45f, w / 2, h / 2)
      canvas.drawRoundRect(
        RectF((w - len) / 2, (h - thick) / 2, (w + len) / 2, (h + thick) / 2), thick / 2, thick / 2, line,
      )
      canvas.drawLine(w / 2, (h - thick) / 2, w / 2, (h + thick) / 2, line)
      canvas.restore()
    }
  }

  private class Check(context: Context) : View(context) {
    private val bg = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.parseColor(TURQUOISE) }
    private val line = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = Color.WHITE
      style = Paint.Style.STROKE
      strokeCap = Paint.Cap.ROUND
      strokeJoin = Paint.Join.ROUND
    }

    override fun onDraw(canvas: Canvas) {
      val s = width.toFloat()
      canvas.drawCircle(s / 2, s / 2, s / 2, bg)
      line.strokeWidth = s * 0.07f
      canvas.drawPath(
        Path().apply {
          moveTo(s * 0.32f, s * 0.52f)
          lineTo(s * 0.45f, s * 0.64f)
          lineTo(s * 0.69f, s * 0.38f)
        },
        line,
      )
    }
  }
}
