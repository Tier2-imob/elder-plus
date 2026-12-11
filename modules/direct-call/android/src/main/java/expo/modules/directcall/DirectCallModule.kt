package expo.modules.directcall

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** A permissão de ligar ainda não foi concedida pelo usuário. */
class CallPermissionException : CodedException("A permissão de ligar (CALL_PHONE) não foi concedida")

/** O número está vazio ou tem caracteres que não fazem parte de um telefone. */
class InvalidNumberException : CodedException("Número de telefone inválido")

/**
 * Liga para um número direto, sem abrir o discador nem pedir confirmação (Intent ACTION_CALL).
 * Só Android. A permissão é pedida pelo lado JS (PermissionsAndroid) antes de chamar `call`.
 */
class DirectCallModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("DirectCall")

    AsyncFunction("call") { number: String ->
      val clean = number.trim()
      if (clean.isEmpty() || !clean.all { it.isDigit() || it == '+' }) throw InvalidNumberException()

      val context = appContext.reactContext ?: throw expo.modules.kotlin.exception.Exceptions.ReactContextLost()
      if (context.checkSelfPermission(Manifest.permission.CALL_PHONE) != PackageManager.PERMISSION_GRANTED) {
        throw CallPermissionException()
      }

      val intent = Intent(Intent.ACTION_CALL, Uri.fromParts("tel", clean, null))
      val activity = appContext.currentActivity
      if (activity != null) {
        activity.startActivity(intent)
      } else {
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
      }
    }
  }
}
