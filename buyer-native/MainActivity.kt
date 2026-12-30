package id.web.rakxz.rakxz_store

import android.app.DownloadManager
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.provider.Settings
import android.webkit.MimeTypeMap
import androidx.core.content.FileProvider
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class ApkProvider : FileProvider()

class MainActivity : FlutterActivity() {
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "rakxz/update")
            .setMethodCallHandler { call, result ->
                when (call.method) {
                    "build" -> {
                        @Suppress("DEPRECATION")
                        result.success(packageManager.getPackageInfo(packageName, 0).versionCode)
                    }
                    "folder" -> result.success(File(cacheDir, "update").apply { mkdirs() }.absolutePath)
                    "install" -> result.success(install(File(call.argument<String>("path")!!)))
                    else -> result.notImplemented()
                }
            }
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "rakxz/download")
            .setMethodCallHandler { call, result ->
                if (call.method == "background") {
                    val url = call.argument<String>("url")
                    val file = call.argument<String>("name")
                    if (url == null || file == null || Build.VERSION.SDK_INT < 29) {
                        result.success(false)
                    } else {
                        Thread {
                            val started = background(url, file)
                            runOnUiThread { result.success(started) }
                        }.start()
                    }
                    return@setMethodCallHandler
                }
                val name = call.argument<String>("name")
                val bytes = call.argument<ByteArray>("bytes")
                if (call.method != "save" || name == null || bytes == null) {
                    result.notImplemented()
                } else if (Build.VERSION.SDK_INT < 29) {
                    // Android 9 ke bawah: aplikasi memakai dialog simpan.
                    result.success(false)
                } else {
                    Thread {
                        val saved = save(name, bytes)
                        runOnUiThread { result.success(saved) }
                    }.start()
                }
            }
    }

    // false = pengguna diarahkan dulu ke izin "pasang aplikasi" dari RAKXZ STORE.
    private fun install(apk: File): Boolean {
        if (Build.VERSION.SDK_INT >= 26 && !packageManager.canRequestPackageInstalls()) {
            startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:$packageName")))
            return false
        }
        val uri = FileProvider.getUriForFile(this, "$packageName.apk", apk)
        startActivity(Intent(Intent.ACTION_VIEW)
            .setDataAndType(uri, "application/vnd.android.package-archive")
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK))
        return true
    }

    // Diserahkan ke DownloadManager Android: tetap berjalan walau aplikasi ditutup.
    // false = server menolak, halaman mengunduh dengan cara biasa.
    private fun background(url: String, name: String): Boolean = try {
        val probe = URL(url).openConnection() as HttpURLConnection
        probe.connectTimeout = 8000
        probe.readTimeout = 8000
        probe.setRequestProperty("User-Agent", "Mozilla/5.0")
        val code = probe.responseCode
        val type = probe.contentType?.substringBefore(';')?.trim()?.lowercase() ?: ""
        probe.disconnect()
        if (code != 200 || type == "text/html" || !url.startsWith("https://")) {
            false
        } else {
            val ext = MimeTypeMap.getSingleton().getExtensionFromMimeType(type)
            val file = if (Regex("\\.[A-Za-z0-9]{2,5}$").containsMatchIn(name) || ext == null) name else "$name.$ext"
            val request = DownloadManager.Request(Uri.parse(url))
                .setTitle(file)
                .addRequestHeader("User-Agent", "Mozilla/5.0")
                .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                .setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, file)
            (getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager).enqueue(request)
            true
        }
    } catch (e: Exception) {
        false
    }

    private fun save(name: String, bytes: ByteArray): Boolean {
        val type = MimeTypeMap.getSingleton()
            .getMimeTypeFromExtension(name.substringAfterLast('.', "").lowercase())
            ?: "application/octet-stream"
        val values = ContentValues().apply {
            put(MediaStore.Downloads.DISPLAY_NAME, name)
            put(MediaStore.Downloads.MIME_TYPE, type)
            put(MediaStore.Downloads.IS_PENDING, 1)
        }
        val uri = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values) ?: return false
        return try {
            contentResolver.openOutputStream(uri)!!.use { it.write(bytes) }
            values.clear()
            values.put(MediaStore.Downloads.IS_PENDING, 0)
            contentResolver.update(uri, values, null, null)
            true
        } catch (e: Exception) {
            contentResolver.delete(uri, null, null)
            false
        }
    }
}
