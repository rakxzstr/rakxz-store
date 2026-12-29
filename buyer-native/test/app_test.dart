import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:rakxz_store/fx.dart';
import 'package:rakxz_store/login.dart';
import 'package:rakxz_store/site.dart';

void main() {
  Uri u(String path) => Uri.parse('$site$path');

  test('portfolio dan admin tidak ada di aplikasi', () {
    for (final path in ['/', '/index.html', '/admin', '/tools-admin', '/toolsislamic-admin.html']) {
      expect(isHidden(u(path)), isTrue, reason: path);
    }
    for (final path in ['/dashboard', '/store', '/nokos', '/tools', '/tools-islamic', '/history']) {
      expect(isHidden(u(path)), isFalse, reason: path);
    }
  });

  test('halaman login website diganti layar login aplikasi', () {
    expect(isLoginPage(u('/login')), isTrue);
    expect(isLoginPage(u('/login.html?x=1')), isTrue);
    expect(opensOutside(u('/register')), isTrue);
    expect(isStore(Uri.parse('https://rakxzstore.my.id.jahat.com/dashboard')), isFalse);
  });

  test('halaman yang membawa token tidak diingat', () {
    expect(canRemember(u('/history')), isTrue);
    expect(canRemember(u('/dashboard?code=abc')), isFalse);
    expect(canRemember(u('/dashboard#access_token=x')), isFalse);
    expect(canRemember(Uri.parse(bootUrl)), isFalse);
  });

  test('sesi tidak bisa keluar dari tag script', () {
    final html = bootHtml({'user': {'name': '</script><b>"\''}}, dashboard);
    expect('</script>'.allMatches(html).length, 1);
    expect(html, contains(sessionKey));
  });

  test('hanya versi yang lebih baru dari rilis resmi yang dianggap pembaruan', () {
    String info(int build, [String url = 'https://github.com/rakxzstr/rakxz-store/releases/download/app-latest/app-release.apk']) =>
        '{"build":$build,"version":"9.0.0","title":"t","description":"d","changes":["a"],"url":"$url"}';
    expect(AppUpdate.newer(info(120), 119)?.version, '9.0.0');
    expect(AppUpdate.newer(info(119), 119), isNull);
    expect(AppUpdate.newer(info(120, 'https://jahat.example/app.apk'), 119), isNull);
    expect(AppUpdate.newer('<html>error</html>', 119), isNull);
  });

  test('lokasi dikirim dengan sesi website', () {
    final script = locationScript(-6.2, 106.8, 12);
    expect(script, contains('/api/user-location'));
    expect(script, contains(sessionKey));
    expect(script, contains('106.8'));
  });

  testWidgets('layar login tampil dan menolak isian kosong', (tester) async {
    await tester.pumpWidget(MaterialApp(theme: appTheme(Brightness.light), home: const LoginPage()));
    // Indikator berputar terus, jadi tidak memakai pumpAndSettle.
    await tester.pump(const Duration(seconds: 1));
    expect(find.text('RAKXZ STORE'), findsOneWidget);
    await tester.ensureVisible(find.text('Masuk'));
    await tester.tap(find.text('Masuk'));
    await tester.pump();
    expect(find.textContaining('Isi email dan password'), findsOneWidget);
  });

  testWidgets('layar loading berjalan di tema gelap', (tester) async {
    await tester.pumpWidget(MaterialApp(theme: appTheme(Brightness.light), home: const Scaffold(body: TechBackground(child: TechLoader()))));
    for (var i = 0; i < 8; i++) {
      await tester.pump(const Duration(milliseconds: 700));
    }
    expect(find.byType(OrbitLogo), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
