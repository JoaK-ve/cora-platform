package digital.joak.cora.alarm

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.net.Uri
import android.os.Build
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

/**
 * Alertas de medicación en CORA Protegido (0.9.0).
 *
 * El teléfono guarda las pautas y pone su propia alarma (AlarmManager, como un despertador): suena
 * con la app cerrada y sin conexión, y se vuelve a poner al reiniciar. El servidor manda además un
 * aviso de respaldo a la hora; si la toma ya ha sonado aquí, se ignora.
 *
 * Una «toma» se identifica por su hora local: «YYYY-MM-DD HH:MM» (igual que en el servidor).
 */
object MedAlarm {
  const val CHANNEL = "medicacion-1"
  const val EXTRA_SLOT = "cora.slot"
  const val ACTION_FIRE = "digital.joak.cora.MED_FIRE"
  const val ACTION_AGAIN = "digital.joak.cora.MED_AGAIN"
  const val ACTION_TAKEN = "digital.joak.cora.MED_TAKEN"
  const val ACTION_SNOOZE = "digital.joak.cora.MED_SNOOZE"

  const val SNOOZE_MS = 10 * 60_000L
  /** Sin respuesta, vuelve a sonar solo a los 10 y a los 20 min; a los 30 avisa el servidor. */
  private const val MAX_AUTO_REPEATS = 2
  /** Al encender el móvil se enseña la toma que tocaba hace menos de una hora. */
  private const val CATCH_UP_MS = 60 * 60_000L
  private const val KEEP_STATE_MS = 3 * 24 * 60 * 60_000L

  private const val PREFS = "cora_meds"
  private val SLOT = Regex("^\\d{4}-\\d{2}-\\d{2} \\d{2}:\\d{2}$")

  data class Item(val name: String, val dose: String)

  fun soundUri(context: Context): Uri =
    Uri.parse("android.resource://${context.packageName}/${R.raw.cora_medicacion}")

  private fun prefs(c: Context) = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
  private fun fmt() = SimpleDateFormat("yyyy-MM-dd HH:mm", Locale.ROOT)

  private fun obj(c: Context, key: String) =
    try {
      JSONObject(prefs(c).getString(key, null) ?: "{}")
    } catch (_: Exception) {
      JSONObject()
    }

  // ---------------------------------------------------------------------------------------------
  // Pautas
  // ---------------------------------------------------------------------------------------------
  private fun meds(c: Context): JSONArray =
    try {
      JSONArray(prefs(c).getString("items", null) ?: "[]")
    } catch (_: Exception) {
      JSONArray()
    }

  private fun saveMeds(c: Context, a: JSONArray) = prefs(c).edit().putString("items", a.toString()).commit()

  /** Lista completa desde el servidor (la app la pide al abrirse y con cada posición). */
  @Synchronized
  fun setAll(c: Context, json: String) {
    val a = JSONArray(json)
    if (a.toString() != meds(c).toString()) saveMeds(c, a)
    scheduleNext(c)
  }

  /** Una pauta nueva, cambiada o quitada (aviso de Google al guardarla en Familia). */
  @Synchronized
  fun upsert(c: Context, json: String) {
    val m = JSONObject(json)
    val id = m.getString("id")
    val old = meds(c)
    val out = JSONArray()
    for (i in 0 until old.length()) old.getJSONObject(i).let { if (it.optString("id") != id) out.put(it) }
    if (m.optBoolean("active", true)) out.put(m)
    saveMeds(c, out)
    scheduleNext(c)
  }

  /** Teléfono desvinculado: fuera pautas, alarmas y avisos. */
  @Synchronized
  fun clear(c: Context) {
    val nm = c.getSystemService(NotificationManager::class.java)
    for (slot in obj(c, "state").keys()) {
      nm.cancel(tag(slot), 0)
      cancelAgain(c, slot)
    }
    prefs(c).edit().clear().commit()
    scheduleNext(c)
  }

  private fun appliesOn(m: JSONObject, day: Calendar): Boolean {
    val bit = (day.get(Calendar.DAY_OF_WEEK) + 5) % 7 // lunes = 0
    if (m.optInt("days", 127) and (1 shl bit) == 0) return false
    val date = fmt().format(day.time).substring(0, 10)
    fun field(k: String) = if (m.isNull(k)) "" else m.optString(k, "")
    val paused = field("paused_until")
    // Tratamiento (0.10.0): solo entre su primer y su último día, los dos incluidos.
    val starts = field("starts_on")
    val ends = field("ends_on")
    return (paused.isEmpty() || date > paused) && (starts.isEmpty() || date >= starts) && (ends.isEmpty() || date <= ends)
  }

  /** Medicinas que tocan en una toma. */
  fun itemsFor(c: Context, slot: String): List<Item> {
    val day = Calendar.getInstance().apply { time = fmt().parse(slot) ?: return emptyList() }
    val a = meds(c)
    val out = ArrayList<Item>()
    for (i in 0 until a.length()) {
      val m = a.getJSONObject(i)
      val times = m.optJSONArray("times") ?: continue
      if (!appliesOn(m, day)) continue
      if ((0 until times.length()).any { times.getString(it) == slot.substring(11) }) {
        out.add(Item(m.optString("name"), m.optString("dose")))
      }
    }
    return out.sortedBy { it.name }
  }

  /** Tomas con hora en [from, to), de la más próxima a la más lejana. */
  private fun slots(c: Context, from: Long, days: IntRange): List<Pair<Long, String>> {
    val a = meds(c)
    val out = sortedMapOf<Long, String>()
    for (d in days) {
      val day = Calendar.getInstance().apply { timeInMillis = from; add(Calendar.DAY_OF_YEAR, d) }
      for (i in 0 until a.length()) {
        val m = a.getJSONObject(i)
        val times = m.optJSONArray("times") ?: continue
        if (!appliesOn(m, day)) continue
        for (k in 0 until times.length()) {
          val hm = times.getString(k).split(":")
          val at = (day.clone() as Calendar).apply {
            set(Calendar.HOUR_OF_DAY, hm[0].toInt())
            set(Calendar.MINUTE, hm[1].toInt())
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
          }
          out[at.timeInMillis] = fmt().format(day.time).substring(0, 10) + " " + times.getString(k)
        }
      }
    }
    return out.map { it.key to it.value }
  }

  private fun nextSlot(c: Context, now: Long): Pair<Long, String>? {
    if (meds(c).length() == 0) return null
    // Por semanas, hasta 10 (una pausa dura como mucho 60 días).
    for (w in 0..9) slots(c, now, w * 7..w * 7 + 6).firstOrNull { it.first > now }?.let { return it }
    return null
  }

  // ---------------------------------------------------------------------------------------------
  // Alarmas
  // ---------------------------------------------------------------------------------------------
  private fun flags() = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE

  private fun broadcast(c: Context, action: String, slot: String, code: Int): PendingIntent =
    PendingIntent.getBroadcast(
      c, code, Intent(c, MedReceiver::class.java).setAction(action).putExtra(EXTRA_SLOT, slot), flags(),
    )

  private fun setAlarm(c: Context, at: Long, pi: PendingIntent) {
    val am = c.getSystemService(AlarmManager::class.java)
    try {
      // La alarma más fiable de Android (la de los despertadores): sale también en reposo.
      val show = SosAlarm.openAppIntent(c)?.let { PendingIntent.getActivity(c, 7001, it, flags()) }
      am.setAlarmClock(AlarmManager.AlarmClockInfo(at, show), pi)
    } catch (_: SecurityException) {
      // Sin permiso de alarmas exactas: puede retrasarse unos minutos.
      am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
    }
  }

  /** Pone la alarma de la próxima toma (solo hay una puesta; cada una pone la siguiente). */
  @Synchronized
  fun scheduleNext(c: Context) {
    val next = nextSlot(c, System.currentTimeMillis())
    if (next == null) {
      val old = broadcast(c, ACTION_FIRE, "", 7000)
      c.getSystemService(AlarmManager::class.java).cancel(old)
      prefs(c).edit().remove("next").apply()
      return
    }
    setAlarm(c, next.first, broadcast(c, ACTION_FIRE, next.second, 7000))
    prefs(c).edit().putString("next", next.second).apply()
  }

  private fun again(c: Context, slot: String) =
    setAlarm(c, System.currentTimeMillis() + SNOOZE_MS, broadcast(c, ACTION_AGAIN, slot, slot.hashCode()))

  private fun cancelAgain(c: Context, slot: String) =
    c.getSystemService(AlarmManager::class.java).cancel(broadcast(c, ACTION_AGAIN, slot, slot.hashCode()))

  /** Tras encender el móvil, cambiar la hora o actualizar la app. */
  @Synchronized
  fun restore(c: Context, catchUp: Boolean) {
    if (catchUp) {
      val now = System.currentTimeMillis()
      slots(c, now, -1..0).filter { it.first in (now - CATCH_UP_MS)..now }.forEach { (_, slot) ->
        val st = obj(c, "state").optJSONObject(slot)
        if (st == null) fire(c, slot, itemsFor(c, slot), "al encender")
        else if (st.optLong("answered") == 0L) present(c, slot, "al encender")
      }
    }
    scheduleNext(c)
  }

  // ---------------------------------------------------------------------------------------------
  // Tomas
  // ---------------------------------------------------------------------------------------------
  private fun putState(c: Context, slot: String, st: JSONObject) {
    val all = obj(c, "state")
    val limit = fmt().format(Date(System.currentTimeMillis() - KEEP_STATE_MS))
    for (k in all.keys().asSequence().toList()) if (k < limit) all.remove(k)
    all.put(slot, st)
    prefs(c).edit().putString("state", all.toString()).commit()
  }

  fun stateItems(c: Context, slot: String): List<Item> {
    val a = obj(c, "state").optJSONObject(slot)?.optJSONArray("items") ?: return emptyList()
    return (0 until a.length()).map { a.getJSONObject(it).let { o -> Item(o.optString("name"), o.optString("dose")) } }
  }

  /** Toca una toma: suena una sola vez aunque la pidan la alarma del móvil y el servidor. */
  @Synchronized
  fun fire(c: Context, slot: String, items: List<Item>, via: String) {
    if (!SLOT.matches(slot) || items.isEmpty() || obj(c, "state").has(slot)) return
    val arr = JSONArray()
    items.forEach { arr.put(JSONObject().put("name", it.name).put("dose", it.dose)) }
    putState(c, slot, JSONObject().put("items", arr).put("autos", 0).put("answered", 0L))
    present(c, slot, via)
    again(c, slot)
  }

  /** Aviso de respaldo del servidor: {"slot": "...", "items": [{"name", "dose"}]}. */
  fun fireFromServer(c: Context, json: String) {
    val o = JSONObject(json)
    val a = o.getJSONArray("items")
    fire(
      c,
      o.getString("slot"),
      (0 until a.length()).map { i -> a.getJSONObject(i).let { Item(it.optString("name"), it.optString("dose")) } },
      "aviso del servidor",
    )
  }

  /** «Recuérdamelo en 10 minutos» o sin respuesta: vuelve a sonar. */
  @Synchronized
  fun onAgain(c: Context, slot: String) {
    val st = obj(c, "state").optJSONObject(slot) ?: return
    // Confirmada, o quitada en Familia mientras tanto.
    if (st.optLong("answered") > 0L || itemsFor(c, slot).isEmpty()) {
      cancelNotification(c, slot)
      return
    }
    present(c, slot, "repetición")
    val autos = st.optInt("autos")
    if (autos < MAX_AUTO_REPEATS - 1) {
      putState(c, slot, st.put("autos", autos + 1))
      again(c, slot)
    }
  }

  @Synchronized
  fun snooze(c: Context, slot: String) {
    cancelNotification(c, slot)
    again(c, slot)
    log(c, "$slot aplazada 10 min")
  }

  /** «Ya la tomé»: se guarda aquí primero; la app se lo dice al servidor cuando puede. */
  @Synchronized
  fun answer(c: Context, slot: String) {
    if (!SLOT.matches(slot)) return
    val st = obj(c, "state").optJSONObject(slot) ?: JSONObject().put("items", JSONArray())
    if (st.optLong("answered") == 0L) {
      val now = System.currentTimeMillis()
      putState(c, slot, st.put("answered", now))
      prefs(c).edit().putString("answers", obj(c, "answers").put(slot, now).toString()).commit()
      log(c, "$slot confirmada")
    }
    cancelAgain(c, slot)
    cancelNotification(c, slot)
  }

  /** Confirmaciones que el servidor todavía no tiene: {"YYYY-MM-DD HH:MM": ms}. */
  fun answers(c: Context): String = obj(c, "answers").toString()

  @Synchronized
  fun answerDone(c: Context, slot: String, recorded: Boolean) {
    val a = obj(c, "answers")
    a.remove(slot)
    prefs(c).edit().putString("answers", a.toString()).commit()
    if (recorded) {
      log(c, "$slot enviada al servidor")
      MedAlarmActivity.onSent(slot)
    }
  }

  // ---------------------------------------------------------------------------------------------
  // Aviso y pantalla grande
  // ---------------------------------------------------------------------------------------------
  private fun tag(slot: String) = "med:$slot"

  private fun cancelNotification(c: Context, slot: String) =
    c.getSystemService(NotificationManager::class.java).cancel(tag(slot), 0)

  private fun ensureChannel(c: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val nm = c.getSystemService(NotificationManager::class.java)
    if (nm.getNotificationChannel(CHANNEL) != null) return
    val ch = NotificationChannel(CHANNEL, "Medicación", NotificationManager.IMPORTANCE_HIGH)
    ch.description = "Aviso a la hora de cada medicina"
    ch.lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    ch.enableVibration(true)
    ch.vibrationPattern = longArrayOf(0, 400, 200, 400)
    ch.setSound(
      soundUri(c),
      AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_ALARM)
        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
        .build(),
    )
    nm.createNotificationChannel(ch)
  }

  private fun present(c: Context, slot: String, via: String) {
    val items = stateItems(c, slot)
    ensureChannel(c)
    val code = slot.hashCode()
    val full = Intent(c, MedAlarmActivity::class.java)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_USER_ACTION)
      .putExtra(EXTRA_SLOT, slot)
    val fullPi = PendingIntent.getActivity(c, code, full, flags())
    val builder =
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) Notification.Builder(c, CHANNEL)
      else @Suppress("DEPRECATION") Notification.Builder(c).setPriority(Notification.PRIORITY_MAX)
    @Suppress("DEPRECATION")
    val n = builder
      .setSmallIcon(c.applicationInfo.icon.takeIf { it != 0 } ?: android.R.drawable.ic_dialog_info)
      .setContentTitle("Es la hora de tu medicación")
      .setContentText(items.joinToString(", ") { it.name })
      .setCategory(Notification.CATEGORY_ALARM)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .setOngoing(true)
      .setContentIntent(fullPi)
      .setFullScreenIntent(fullPi, true)
      .addAction(0, takenLabel(items.size), broadcast(c, ACTION_TAKEN, slot, code + 1))
      .addAction(0, "En 10 minutos", broadcast(c, ACTION_SNOOZE, slot, code + 2))
      .build()
    val nm = c.getSystemService(NotificationManager::class.java)
    // Quitar y volver a poner: actualizar un aviso ya visible no suena ni abre la pantalla.
    nm.cancel(tag(slot), 0)
    nm.notify(tag(slot), 0, n)
    var direct = "no"
    if (SosAlarm.canOverlay(c)) {
      direct = try {
        c.startActivity(full)
        "sí"
      } catch (e: Exception) {
        "error ${e.javaClass.simpleName}"
      }
    }
    log(
      c,
      "$slot mostrada ($via) · pantalla completa ${if (SosAlarm.canFullScreen(c)) "permitida" else "NO permitida"}" +
        " · apertura directa $direct",
    )
  }

  fun takenLabel(n: Int) = if (n > 1) "Ya las tomé" else "Ya la tomé"

  // ---------------------------------------------------------------------------------------------
  // Diagnóstico (Protegido, al final de la pantalla). Sin nombres de medicinas.
  // ---------------------------------------------------------------------------------------------
  fun log(c: Context, msg: String) {
    val at = SimpleDateFormat("dd/MM HH:mm:ss", Locale.ROOT).format(Date())
    prefs(c).edit().putString("log", "$at $msg").apply()
    android.util.Log.i("CoraMed", msg)
  }

  fun diag(c: Context): String =
    "próxima ${prefs(c).getString("next", null) ?: "ninguna"} · último: ${prefs(c).getString("log", null) ?: "nada"}"
}
