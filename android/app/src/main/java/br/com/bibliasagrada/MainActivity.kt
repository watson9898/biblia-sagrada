package br.com.bibliasagrada

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.ClipData
import android.content.ClipboardManager
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import android.view.View
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.window.OnBackInvokedDispatcher
import java.io.File
import java.io.FileOutputStream

class MainActivity : Activity() {
    private lateinit var web: WebView
    private var confortoPendente: Int = -1
    private var fileCallback: ValueCallback<Array<Uri>>? = null

    companion object {
        private const val REQ_NOTIF = 101
        private const val REQ_ARQUIVO = 102
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        confortoPendente = intent.getIntExtra(PalavrasDoDia.EXTRA_CONFORTO, -1)

        web = WebView(this)
        web.setBackgroundColor(Color.parseColor("#F6F0E4"))
        with(web.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true
            builtInZoomControls = false
            textZoom = 100
            allowFileAccess = true
            @Suppress("DEPRECATION")
            allowFileAccessFromFileURLs = true
        }
        web.addJavascriptInterface(PonteNativa(), "Nativo")

        web.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                fileCallback?.onReceiveValue(null)
                fileCallback = filePathCallback
                return try {
                    val i = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = "*/*"
                        putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("application/json", "text/plain"))
                    }
                    @Suppress("DEPRECATION")
                    startActivityForResult(i, REQ_ARQUIVO)
                    true
                } catch (_: Exception) {
                    fileCallback = null
                    false
                }
            }
        }

        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) =
                !request.url.toString().startsWith("file:///android_asset/")
        }

        if (Build.VERSION.SDK_INT >= 30) {
            web.setOnApplyWindowInsetsListener { v, insets ->
                val bars = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout())
                val ime = insets.getInsets(WindowInsets.Type.ime())
                v.setPadding(bars.left, bars.top, bars.right, maxOf(bars.bottom, ime.bottom))
                WindowInsets.CONSUMED
            }
        }

        setContentView(web)
        if (savedInstanceState != null) web.restoreState(savedInstanceState)
        else web.loadUrl("file:///android_asset/index.html")

        if (Build.VERSION.SDK_INT >= 33) {
            onBackInvokedDispatcher.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT) {
                handleBack()
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        val idx = intent.getIntExtra(PalavrasDoDia.EXTRA_CONFORTO, -1)
        if (idx >= 0) {
            web.evaluateJavascript("window.abrirConforto && window.abrirConforto($idx);", null)
        }
    }

    @Deprecated("File chooser callback")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == REQ_ARQUIVO) {
            val res = if (resultCode == RESULT_OK && data?.data != null) arrayOf(data.data!!) else null
            fileCallback?.onReceiveValue(res)
            fileCallback = null
        }
    }

    private fun handleBack() {
        web.evaluateJavascript("window.appBack ? window.appBack() : false") { r ->
            if (r != "true") finish()
        }
    }

    @Deprecated("Android < 13")
    override fun onBackPressed() {
        handleBack()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        web.saveState(outState)
    }

    private inner class PonteNativa {
        @JavascriptInterface
        fun corBarras(hex: String, iconeEscuro: Boolean) {
            runOnUiThread {
                try {
                    val cor = Color.parseColor(hex)
                    @Suppress("DEPRECATION")
                    window.statusBarColor = cor
                    @Suppress("DEPRECATION")
                    window.navigationBarColor = cor
                    web.setBackgroundColor(cor)
                    if (Build.VERSION.SDK_INT >= 30) {
                        val mask = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS or
                            WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS
                        window.insetsController?.setSystemBarsAppearance(if (iconeEscuro) mask else 0, mask)
                    } else {
                        @Suppress("DEPRECATION")
                        val flags = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR or View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
                        @Suppress("DEPRECATION")
                        window.decorView.systemUiVisibility = if (iconeEscuro) flags else 0
                    }
                } catch (_: Exception) {
                }
            }
        }

        @JavascriptInterface
        fun copiar(texto: String) {
            runOnUiThread {
                val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                cm.setPrimaryClip(ClipData.newPlainText("Bíblia Sagrada", texto))
            }
        }

        @JavascriptInterface
        fun compartilharTexto(texto: String) {
            runOnUiThread {
                val i = Intent(Intent.ACTION_SEND).apply {
                    type = "text/plain"
                    putExtra(Intent.EXTRA_TEXT, texto)
                }
                startActivity(Intent.createChooser(i, "Compartilhar versículo"))
            }
        }

        @JavascriptInterface
        fun compartilharImagem(base64Png: String, legenda: String) {
            runOnUiThread {
                try {
                    val bytes = Base64.decode(base64Png, Base64.DEFAULT)
                    val arq = File(ShareProvider.pasta(this@MainActivity), "versiculo.png")
                    arq.writeBytes(bytes)
                    val uri = ShareProvider.uriPara(arq.name)
                    val i = Intent(Intent.ACTION_SEND).apply {
                        type = "image/png"
                        putExtra(Intent.EXTRA_STREAM, uri)
                        putExtra(Intent.EXTRA_TEXT, legenda)
                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    }
                    startActivity(Intent.createChooser(i, "Publicar versículo"))
                } catch (_: Exception) {
                }
            }
        }

        @JavascriptInterface
        fun salvarImagem(base64Png: String): Boolean {
            return try {
                val bytes = Base64.decode(base64Png, Base64.DEFAULT)
                val nome = "BibliaSagrada_${System.currentTimeMillis()}.png"
                if (Build.VERSION.SDK_INT >= 29) {
                    val cv = ContentValues().apply {
                        put(MediaStore.Images.Media.DISPLAY_NAME, nome)
                        put(MediaStore.Images.Media.MIME_TYPE, "image/png")
                        put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/Biblia Sagrada")
                        put(MediaStore.Images.Media.IS_PENDING, 1)
                    }
                    val uri = contentResolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, cv) ?: return false
                    contentResolver.openOutputStream(uri)?.use { it.write(bytes) } ?: return false
                    cv.clear()
                    cv.put(MediaStore.Images.Media.IS_PENDING, 0)
                    contentResolver.update(uri, cv, null, null)
                    true
                } else {
                    @Suppress("DEPRECATION")
                    val dir = File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_PICTURES), "Biblia Sagrada")
                    dir.mkdirs()
                    FileOutputStream(File(dir, nome)).use { it.write(bytes) }
                    true
                }
            } catch (_: Exception) {
                false
            }
        }

        @JavascriptInterface
        fun compartilharArquivo(conteudo: String, nomeArquivo: String) {
            runOnUiThread {
                try {
                    val seguro = nomeArquivo.replace(Regex("[^A-Za-z0-9._-]"), "_")
                    val arq = File(ShareProvider.pasta(this@MainActivity), seguro)
                    arq.writeText(conteudo, Charsets.UTF_8)
                    val uri = ShareProvider.uriPara(arq.name)
                    val i = Intent(Intent.ACTION_SEND).apply {
                        type = "application/json"
                        putExtra(Intent.EXTRA_STREAM, uri)
                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    }
                    startActivity(Intent.createChooser(i, "Guardar cópia de estudo"))
                } catch (_: Exception) {
                }
            }
        }

        @JavascriptInterface
        fun pedirPermissaoNotificacao() {
            if (Build.VERSION.SDK_INT >= 33 &&
                checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
            ) {
                runOnUiThread {
                    requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), REQ_NOTIF)
                }
            }
        }

        @JavascriptInterface
        fun configurarPalavras(ativo: Boolean, silencio: Boolean) {
            PalavrasDoDia.salvarConfig(this@MainActivity, ativo, silencio)
        }

        @JavascriptInterface
        fun palavraAgora() {
            if (Build.VERSION.SDK_INT >= 33 &&
                checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
            ) {
                pedirPermissaoNotificacao()
                return
            }
            PalavrasDoDia.mostrar(this@MainActivity)
        }

        @JavascriptInterface
        fun conforto(): Int {
            val v = confortoPendente
            confortoPendente = -1
            return v
        }
    }
}
