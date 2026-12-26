import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:rakxz_store/api.dart';
import 'package:rakxz_store/pages/islamic.dart';
import 'package:rakxz_store/pages/tools.dart';
import 'package:rakxz_store/ui.dart';

final seen = <Uri>[];

Object answer(Uri url) {
  if (url.host == 'equran.id') {
    return {
      'code': 200,
      'data': [
        {'nomor': 1, 'namaLatin': 'Al-Fatihah', 'nama': 'الفاتحة', 'arti': 'Pembukaan', 'jumlahAyat': 7}
      ]
    };
  }
  if (url.host == 'api.myquran.com') {
    if (url.path.contains('/cari/')) {
      return {
        'status': true,
        'data': [
          {'id': 'abc', 'lokasi': 'KOTA JAKARTA'}
        ]
      };
    }
    return {
      'status': true,
      'data': {
        'jadwal': {
          '2026-12-26': {'subuh': '04:15', 'maghrib': '18:10'}
        }
      }
    };
  }
  if (url.path == '/api/doa') {
    return {
      'data': [
        {'judul': 'Doa Tidur', 'arab': 'بِاسْمِكَ', 'latin': 'Bismika', 'arti': 'Dengan nama-Mu'}
      ]
    };
  }
  return {
    'status': true,
    'data': {'title': 'Video uji', 'download': 'https://contoh.test/video.mp4'}
  };
}

Future<void> show(WidgetTester tester, Widget page) async {
  tester.view.physicalSize = const Size(360, 720);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(MaterialApp(theme: appTheme(), home: page));
  await tester.pumpAndSettle();
}

void main() {
  setUp(() {
    seen.clear();
    Api.token = () async => 'token-rahasia';
    Api.client = MockClient((request) async {
      // Token akun tidak boleh terkirim ke layanan luar.
      expect(request.headers.containsKey('Authorization'), isFalse);
      seen.add(request.url);
      return http.Response.bytes(utf8.encode(jsonEncode(answer(request.url))), 200,
          headers: {'content-type': 'application/json'});
    });
  });

  testWidgets('Al-Quran, jadwal shalat, dan doa', (tester) async {
    await show(tester, const IslamicPage());
    expect(find.text('Al-Fatihah'), findsOneWidget);
    await tester.tap(find.text('Shalat'));
    await tester.pumpAndSettle();
    expect(find.text('04:15'), findsOneWidget);
    await tester.tap(find.text('Doa'));
    await tester.pumpAndSettle();
    expect(find.text('Doa Tidur'), findsOneWidget);
  });

  testWidgets('daftar tools bisa dicari', (tester) async {
    await show(tester, const ToolsPage());
    await tester.enterText(find.byType(TextField), 'tiktok');
    await tester.pumpAndSettle();
    expect(find.textContaining('TikTok'), findsWidgets);
    expect(find.textContaining('CapCut'), findsNothing);
  });

  testWidgets('downloader mengirim link dan menampilkan hasil', (tester) async {
    await show(tester, ToolPage(tools.firstWhere((t) => t.name == 'TikTok')));
    await tester.enterText(find.byType(TextField), 'https://vt.tiktok.com/x');
    await tester.tap(find.text('Proses'));
    await tester.pumpAndSettle();
    expect(seen.single.path, '/api/snaptik/');
    expect(seen.single.queryParameters['url'], 'https://vt.tiktok.com/x');
    expect(find.text('title: Video uji'), findsOneWidget);
    expect(find.text('download'), findsOneWidget);
  });
}
