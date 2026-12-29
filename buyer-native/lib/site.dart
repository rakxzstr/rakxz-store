import 'dart:convert';

const site = 'https://rakxzstore.my.id';
const host = 'rakxzstore.my.id';
const dashboard = '$site/dashboard';
// Halaman kosong tempat sesi login dipindahkan ke website.
const bootUrl = '$site/app-masuk';
// Kunci yang dipakai supabase-js di website untuk menyimpan sesi.
const sessionKey = 'sb-ngkfuwkycldpylgdpdis-auth-token';
const loginCallback = 'id.web.rakxz.store://login-callback';

bool isStore(Uri? uri) => uri != null && uri.scheme == 'https' && uri.host == host;

String _path(Uri uri) => uri.path.toLowerCase().replaceAll(RegExp(r'(\.html)?/*$'), '');

/// Website meminta login: aplikasi menampilkan layar login sendiri (tanpa Cloudflare).
bool isLoginPage(Uri? uri) => isStore(uri) && _path(uri!) == '/login';

/// Halaman yang tidak ada di aplikasi: portfolio (beranda) dan panel admin.
bool isHidden(Uri uri) {
  final path = _path(uri);
  return path == '' || path == '/index' || path == '/portfolio' || path == '/admin' || path.endsWith('-admin');
}

/// Daftar dan reset password dibuka di browser HP.
bool opensOutside(Uri uri) => isStore(uri) && (_path(uri) == '/register' || _path(uri) == '/reset-password');

/// Halaman yang boleh diingat untuk dibuka lagi.
bool canRemember(Uri? uri) =>
    isStore(uri) &&
    !isHidden(uri!) &&
    !isLoginPage(uri) &&
    !opensOutside(uri) &&
    _path(uri) != '/app-masuk' &&
    !uri.toString().contains('access_token') &&
    !uri.queryParameters.containsKey('code');

/// Menyimpan sesi ke website lalu membuka halaman tujuan.
String bootHtml(Map<String, dynamic> session, String path) {
  String js(Object value) => jsonEncode(value).replaceAll('<', r'\u003c');
  return '<!doctype html><body style="background:#ffffff"><script>'
      'localStorage.setItem(${js(sessionKey)},${js(jsonEncode(session))});'
      'location.replace(${js(path)});</script></body>';
}

/// Mengirim lokasi ke server memakai sesi yang tersimpan di website.
String locationScript(double? latitude, double? longitude, double? accuracy) {
  final body = jsonEncode({'latitude': latitude, 'longitude': longitude, 'accuracy': accuracy});
  return '(async()=>{try{const s=JSON.parse(localStorage.getItem(${jsonEncode(sessionKey)}));'
      'if(!s||!s.access_token)return;await fetch("/api/user-location",{method:"POST",'
      'headers:{"content-type":"application/json",authorization:"Bearer "+s.access_token},'
      'body:JSON.stringify($body)});}catch(e){}})();';
}

/// Keterangan versi terbaru dari halaman rilis.
class AppUpdate {
  const AppUpdate(this.build, this.version, this.title, this.description, this.changes, this.url);
  final int build;
  final String version, title, description, url;
  final List<String> changes;

  /// null kalau isinya tidak bisa dipercaya atau tidak lebih baru.
  static AppUpdate? newer(String source, int current) {
    try {
      final data = jsonDecode(source) as Map<String, dynamic>;
      final build = data['build'] as int;
      final url = data['url'] as String;
      if (current <= 0 || build <= current || !url.startsWith('https://github.com/rakxzstr/')) return null;
      return AppUpdate(build, '${data['version']}', '${data['title']}', '${data['description']}',
          [for (final item in data['changes'] as List) '$item'], url);
    } catch (_) {
      return null;
    }
  }
}
