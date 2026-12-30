"""Dijalankan setelah `flutter create`: menyiapkan AndroidManifest.xml."""
import pathlib
import re

path = pathlib.Path(__file__).parent / "android/app/src/main/AndroidManifest.xml"
text = path.read_text(encoding="utf-8")

def put(marker, value):
    global text
    assert marker in text, marker
    text = text.replace(marker, value, 1)

put("<application", "".join(f'<uses-permission android:name="android.permission.{name}"/>\n    ' for name in (
    "INTERNET", "REQUEST_INSTALL_PACKAGES")) + "<application")
# Untuk menyerahkan APK pembaruan ke pemasang Android.
put("</application>", '''    <provider android:name=".ApkProvider" android:authorities="id.web.rakxz.rakxz_store.apk"
            android:exported="false" android:grantUriPermissions="true">
            <meta-data android:name="android.support.FILE_PROVIDER_PATHS" android:resource="@xml/apk_paths"/>
        </provider>
    </application>''')
text = re.sub(r'android:label="[^"]*"', 'android:label="RAKXZ STORE"', text, count=1)
# Sesi login tidak ikut cadangan HP dan tidak ada lalu lintas tanpa HTTPS.
put("<application", '<application android:allowBackup="false" android:fullBackupContent="false" android:usesCleartextTraffic="false"')
# Tautan kembali dari login Google. app_links yang menanganinya, bukan router Flutter.
put("</activity>", """    <meta-data android:name="flutter_deeplinking_enabled" android:value="false"/>
            <intent-filter>
                <action android:name="android.intent.action.VIEW"/>
                <category android:name="android.intent.category.DEFAULT"/>
                <category android:name="android.intent.category.BROWSABLE"/>
                <data android:scheme="id.web.rakxz.store" android:host="login-callback"/>
            </intent-filter>
        </activity>""")
path.write_text(text, encoding="utf-8")

# Unduhan langsung ke folder Download.
activity = pathlib.Path(__file__).parent / "android/app/src/main/kotlin/id/web/rakxz/rakxz_store/MainActivity.kt"
assert activity.exists(), activity
activity.write_text((pathlib.Path(__file__).parent / "MainActivity.kt").read_text(encoding="utf-8"), encoding="utf-8")

# Sisa pustaka x86 milik plugin ikut dibuang (mesin Flutter x86 memang tidak dibuat).
gradle = pathlib.Path(__file__).parent / "android/app/build.gradle.kts"
assert gradle.exists(), gradle
with gradle.open("a", encoding="utf-8") as file:
    file.write('\nandroid {\n    packaging {\n        jniLibs {\n            excludes.add("**/x86/**")\n            excludes.add("**/x86_64/**")\n        }\n    }\n}\n')
