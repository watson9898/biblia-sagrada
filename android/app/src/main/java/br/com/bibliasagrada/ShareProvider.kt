package br.com.bibliasagrada

import android.content.ContentProvider
import android.content.ContentValues
import android.content.Context
import android.database.Cursor
import android.database.MatrixCursor
import android.net.Uri
import android.os.ParcelFileDescriptor
import android.provider.OpenableColumns
import java.io.File
import java.io.FileNotFoundException

/** ContentProvider enxuto para compartilhar imagens e backups sem dependencias externas. */
class ShareProvider : ContentProvider() {
    companion object {
        const val AUTHORITY = "br.com.bibliasagrada.arquivos"

        fun pasta(context: Context): File =
            File(context.cacheDir, "compartilhar").apply { mkdirs() }

        fun uriPara(nomeArquivo: String): Uri =
            Uri.Builder().scheme("content").authority(AUTHORITY).appendPath(nomeArquivo).build()
    }

    private fun resolver(uri: Uri): File {
        val ctx = context ?: throw FileNotFoundException("Sem contexto")
        val nome = uri.lastPathSegment ?: throw FileNotFoundException("Sem nome")
        val base = pasta(ctx).canonicalFile
        val alvo = File(base, nome).canonicalFile
        if (alvo.parentFile != base || !alvo.exists()) {
            throw FileNotFoundException("Arquivo indisponivel")
        }
        return alvo
    }

    override fun onCreate(): Boolean = true

    override fun getType(uri: Uri): String = when {
        uri.lastPathSegment?.endsWith(".png", ignoreCase = true) == true -> "image/png"
        uri.lastPathSegment?.endsWith(".json", ignoreCase = true) == true -> "application/json"
        else -> "application/octet-stream"
    }

    override fun openFile(uri: Uri, mode: String): ParcelFileDescriptor =
        ParcelFileDescriptor.open(resolver(uri), ParcelFileDescriptor.MODE_READ_ONLY)

    override fun query(
        uri: Uri,
        projection: Array<out String>?,
        selection: String?,
        selectionArgs: Array<out String>?,
        sortOrder: String?
    ): Cursor {
        val arquivo = resolver(uri)
        val cols = projection ?: arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE)
        val row = Array<Any?>(cols.size) { i ->
            when (cols[i]) {
                OpenableColumns.DISPLAY_NAME -> arquivo.name
                OpenableColumns.SIZE -> arquivo.length()
                else -> null
            }
        }
        return MatrixCursor(cols, 1).apply { addRow(row) }
    }

    override fun insert(uri: Uri, values: ContentValues?): Uri? = null
    override fun delete(uri: Uri, selection: String?, selectionArgs: Array<out String>?): Int = 0
    override fun update(uri: Uri, values: ContentValues?, selection: String?, selectionArgs: Array<out String>?): Int = 0
}
