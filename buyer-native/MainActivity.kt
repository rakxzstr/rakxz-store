package id.web.rakxz.rakxz_store

import android.content.ContentValues
import android.os.Build
import android.provider.MediaStore
import android.webkit.MimeTypeMap
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "rakxz/download")
            .setMethodCallHandler { call, result ->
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
