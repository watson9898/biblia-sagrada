package br.com.bibliasagrada

import android.Manifest
import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.os.Build
import org.json.JSONArray
import java.util.Calendar
import java.util.TimeZone

/** Agenda e exibe a "Palavra de agora" a cada 3 horas usando exatamente a mesma formula do app web. */
object PalavrasDoDia {
    const val ACTION_PALAVRA = "br.com.bibliasagrada.ACAO_PALAVRA"
    const val EXTRA_CONFORTO = "conforto_indice"

    private const val PREFS = "biblia_prefs"
    private const val KEY_ATIVO = "palavras_ativo"
    private const val KEY_SILENCIO = "palavras_silencio"
    private const val CANAL_ID = "palavras_do_dia"
    private const val NOTIF_ID = 3001
    private const val REQ_ALARM = 3002
    private const val H3 = 3L * 3600L * 1000L

    fun salvarConfig(context: Context, ativo: Boolean, silencio: Boolean) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putBoolean(KEY_ATIVO, ativo)
            .putBoolean(KEY_SILENCIO, silencio)
            .apply()
        if (ativo) agendar(context) else cancelar(context)
    }

    fun estaAtivo(context: Context): Boolean =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean(KEY_ATIVO, true)

    fun silencioAtivo(context: Context): Boolean =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean(KEY_SILENCIO, true)

    private fun pendingAlarm(context: Context): PendingIntent {
        val intent = Intent(context, PalavraReceiver::class.java).setAction(ACTION_PALAVRA)
        return PendingIntent.getBroadcast(
            context,
            REQ_ALARM,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    fun cancelar(context: Context) {
        val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        am.cancel(pendingAlarm(context))
    }

    fun agendar(context: Context) {
        if (!estaAtivo(context)) {
            cancelar(context)
            return
        }
        val silencio = silencioAtivo(context)
        val cal = Calendar.getInstance().apply {
            set(Calendar.MINUTE, 0)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
            val h = get(Calendar.HOUR_OF_DAY)
            val prox = ((h / 3) + 1) * 3
            add(Calendar.HOUR_OF_DAY, prox - h)
            if (silencio) {
                while (get(Calendar.HOUR_OF_DAY) < 6 || get(Calendar.HOUR_OF_DAY) > 21) {
                    add(Calendar.HOUR_OF_DAY, 3)
                }
            }
        }
        val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, cal.timeInMillis, pendingAlarm(context))
    }

    fun indiceDoMomento(total: Int, agoraMs: Long = System.currentTimeMillis()): Int {
        val off = TimeZone.getDefault().getOffset(agoraMs).toLong()
        val slot = (agoraMs + off) / H3
        val mod = ((slot % total) + total) % total
        return ((mod * 37L + 11L) % total).toInt()
    }

    fun mostrar(context: Context) {
        if (Build.VERSION.SDK_INT >= 33 &&
            context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) {
            return
        }
        val arr = try {
            val json = context.assets.open("data/conforto.json").bufferedReader(Charsets.UTF_8).use { it.readText() }
            JSONArray(json)
        } catch (_: Exception) {
            return
        }
        val n = arr.length()
        if (n <= 0) return

        val idx = indiceDoMomento(n)
        val item = arr.getJSONObject(idx)
        val ref = item.optString("r", "Bíblia Sagrada")
        val texto = item.optString("t", "")

        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val canal = NotificationChannel(
            CANAL_ID,
            "Palavras do dia",
            NotificationManager.IMPORTANCE_DEFAULT
        ).apply {
            description = "Um versículo de acolhimento a cada 3 horas"
        }
        nm.createNotificationChannel(canal)

        val openIntent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtra(EXTRA_CONFORTO, idx)
        }
        val pi = PendingIntent.getActivity(
            context,
            idx,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val notif = Notification.Builder(context, CANAL_ID)
            .setSmallIcon(R.drawable.ic_notif)
            .setColor(Color.parseColor("#B08A3E"))
            .setContentTitle("Palavra de agora · $ref")
            .setContentText("“$texto”")
            .setStyle(Notification.BigTextStyle().bigText("“$texto”\n— $ref"))
            .setContentIntent(pi)
            .setAutoCancel(true)
            .build()

        nm.notify(NOTIF_ID, notif)
    }
}
