package br.com.bibliasagrada

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class PalavraReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        when (intent.action) {
            PalavrasDoDia.ACTION_PALAVRA -> {
                if (PalavrasDoDia.estaAtivo(context)) {
                    PalavrasDoDia.mostrar(context)
                    PalavrasDoDia.agendar(context)
                }
            }
            Intent.ACTION_BOOT_COMPLETED, Intent.ACTION_MY_PACKAGE_REPLACED -> {
                PalavrasDoDia.agendar(context)
            }
        }
    }
}
