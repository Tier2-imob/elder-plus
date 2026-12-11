package expo.modules.directcall

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.telephony.PhoneStateListener
import android.telephony.TelephonyCallback
import android.telephony.TelephonyManager
import androidx.annotation.RequiresApi
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** A permissão de ligar ainda não foi concedida pelo usuário. */
class CallPermissionException : CodedException("A permissão de ligar (CALL_PHONE) não foi concedida")

/** O número está vazio ou tem caracteres que não fazem parte de um telefone. */
class InvalidNumberException : CodedException("Número de telefone inválido")

/** Se a ligação não chegar a começar em tantos milissegundos, desistimos de esperar o fim dela. */
private const val CALL_START_TIMEOUT_MS = 15_000L

/**
 * Liga para um número direto, sem abrir o discador nem pedir confirmação (Intent ACTION_CALL).
 * Só Android. As permissões são pedidas pelo lado JS (PermissionsAndroid) antes de chamar o módulo.
 *
 * - `call`: só inicia a ligação.
 * - `callAndWait`: inicia a ligação e só responde quando ela termina, com a duração em segundos
 *   (precisa de READ_PHONE_STATE; sem ela, apenas liga e responde -1). Responde 0 se a ligação nem
 *   chegou a começar.
 */
class DirectCallModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("DirectCall")

    AsyncFunction("call") { number: String ->
      val clean = validNumber(number)
      val context = appContext.reactContext ?: throw expo.modules.kotlin.exception.Exceptions.ReactContextLost()
      requireCallPermission(context)
      startCall(context, clean)
    }

    AsyncFunction("callAndWait") { number: String, promise: Promise ->
      val clean = validNumber(number)
      val context = appContext.reactContext ?: throw expo.modules.kotlin.exception.Exceptions.ReactContextLost()
      requireCallPermission(context)
      // Os ouvintes do telefone precisam ser criados na thread principal.
      Handler(Looper.getMainLooper()).post {
        try {
          callAndWatch(context, clean, promise)
        } catch (e: Exception) {
          promise.reject(CodedException(e))
        }
      }
    }
  }

  private fun validNumber(number: String): String {
    val clean = number.trim()
    if (clean.isEmpty() || !clean.all { it.isDigit() || it == '+' }) throw InvalidNumberException()
    return clean
  }

  private fun requireCallPermission(context: Context) {
    if (context.checkSelfPermission(Manifest.permission.CALL_PHONE) != PackageManager.PERMISSION_GRANTED) {
      throw CallPermissionException()
    }
  }

  private fun startCall(context: Context, number: String) {
    val intent = Intent(Intent.ACTION_CALL, Uri.fromParts("tel", number, null))
    val activity = appContext.currentActivity
    if (activity != null) {
      activity.startActivity(intent)
    } else {
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(intent)
    }
  }

  /** Liga e responde com a duração (s) quando a ligação termina. */
  private fun callAndWatch(context: Context, number: String, promise: Promise) {
    if (context.checkSelfPermission(Manifest.permission.READ_PHONE_STATE) != PackageManager.PERMISSION_GRANTED) {
      startCall(context, number)
      promise.resolve(-1.0)
      return
    }

    val telephony = context.getSystemService(Context.TELEPHONY_SERVICE) as TelephonyManager
    var startedAt = 0L
    var finished = false
    var stop: () -> Unit = {}

    // OFFHOOK = ligação em andamento (inclui discando e chamando); IDLE depois dele = terminou.
    val onState = { state: Int ->
      if (!finished) {
        if (state == TelephonyManager.CALL_STATE_OFFHOOK) {
          if (startedAt == 0L) startedAt = SystemClock.elapsedRealtime()
        } else if (state == TelephonyManager.CALL_STATE_IDLE && startedAt != 0L) {
          finished = true
          stop()
          promise.resolve((SystemClock.elapsedRealtime() - startedAt) / 1000.0)
        }
      }
    }

    stop = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      listenModern(context, telephony, onState)
    } else {
      listenLegacy(telephony, onState)
    }

    Handler(Looper.getMainLooper()).postDelayed({
      if (!finished && startedAt == 0L) {
        finished = true
        stop()
        promise.resolve(0.0)
      }
    }, CALL_START_TIMEOUT_MS)

    startCall(context, number)
  }

  @RequiresApi(Build.VERSION_CODES.S)
  private fun listenModern(context: Context, telephony: TelephonyManager, onState: (Int) -> Unit): () -> Unit {
    val callback = object : TelephonyCallback(), TelephonyCallback.CallStateListener {
      override fun onCallStateChanged(state: Int) = onState(state)
    }
    telephony.registerTelephonyCallback(context.mainExecutor, callback)
    return { telephony.unregisterTelephonyCallback(callback) }
  }

  @Suppress("DEPRECATION")
  private fun listenLegacy(telephony: TelephonyManager, onState: (Int) -> Unit): () -> Unit {
    val listener = object : PhoneStateListener() {
      override fun onCallStateChanged(state: Int, phoneNumber: String?) = onState(state)
    }
    telephony.listen(listener, PhoneStateListener.LISTEN_CALL_STATE)
    return { telephony.listen(listener, PhoneStateListener.LISTEN_NONE) }
  }
}
