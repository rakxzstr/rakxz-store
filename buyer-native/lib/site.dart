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
  return '<!doctype html><body style="background:#153e8a"><script>'
      'localStorage.setItem(${js(sessionKey)},${js(jsonEncode(session))});'
      'location.replace(${js(path)});</script></body>';
}
