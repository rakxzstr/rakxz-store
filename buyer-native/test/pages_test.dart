import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:rakxz_store/api.dart';
import 'package:rakxz_store/pages/account.dart';
import 'package:rakxz_store/pages/dashboard.dart';
import 'package:rakxz_store/pages/deposit.dart';
import 'package:rakxz_store/pages/history.dart';
import 'package:rakxz_store/pages/nokos.dart';
import 'package:rakxz_store/pages/store.dart';
import 'package:rakxz_store/ui.dart';

final posted = <String, Map<String, dynamic>>{};

Map<String, dynamic> reply(http.Request request) {
  final name = request.url.pathSegments.last;
  if (request.method == 'POST') {
    posted[name] = jsonDecode(request.body) as Map<String, dynamic>;
    return {'ok': true, 'orderId': 'RKZ-0000000001', 'balance': 1000};
  }
  switch (name) {
    case 'buyer-dashboard':
      return {
        'ok': true,
        'user': {'display_name': 'Pembeli Uji', 'email': 'uji@example.com'},
        'balance': 125000,
        'orderCount': 3,
        'store': {'isOpen': true}
      };
    case 'buyer-profile':
      return {
        'ok': true,
        'profile': {'email': 'uji@example.com', 'display_name': 'Pembeli Uji', 'phone_number': '08123456789'}
      };
    case 'order-history':
      return {
        'ok': true,
        'orders': [
          {'order_id': 'RKZ-1', 'product': 'VORCELIGHT', 'license': 'FULL UP PERMANEN', 'price': 20000, 'username': 'uji', 'request_password': 'rahasia', 'status': 'Berhasil'}
        ]
      };
    case 'wallet-deposit-history':
      return {
        'ok': true,
        'deposits': [
          {'deposit_id': 'RKZD-1', 'amount': 10000, 'payment_total': 10012, 'status': 'paid'}
        ]
      };
    case 'otp':
      if (request.url.queryParameters['action'] == 'countries') {
        return {
          'countries': [
            {'code': 6, 'name': 'Indonesia'}
          ]
        };
      }
      if (request.url.queryParameters['action'] == 'services') {
        return {
          'services': [
            {'id': 'wa|x|y', 'name': 'WhatsApp', 'price': 6000, 'stock': 5}
          ]
        };
      }
      return {
        'balance': 50000,
        'orders': [
          {'id': 'a', 'server': '8', 'service_name': 'Layanan dengan nama yang sangat panjang sekali', 'country_name': 'Tanpa negara', 'number': '628123456789', 'price': 6000, 'status': 'pending', 'expires_at': '2099-01-01T00:00:00Z'}
        ]
      };
    case 'get-game-topup-catalog':
      return {
        'ok': true,
        'items': [
          {'game_key': 'ml', 'game_name': 'Mobile Legends', 'item_name': '86 Diamond', 'price': 22000}
        ]
      };
  }
  return {'ok': true};
}

Future<void> show(WidgetTester tester, Widget page) async {
  // Ukuran HP kecil, supaya teks yang meluber ketahuan.
  tester.view.physicalSize = const Size(360, 720);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(MaterialApp(theme: appTheme(), home: Scaffold(body: page)));
  await tester.pump(const Duration(milliseconds: 100));
  await tester.pump(const Duration(milliseconds: 100));
}

void main() {
  setUp(() {
    posted.clear();
    Api.token = () async => 'token-uji';
    Api.client = MockClient((request) async {
      expect(request.headers['Authorization'], 'Bearer token-uji');
      return http.Response(jsonEncode(reply(request)), 200);
    });
  });

  test('format rupiah dan ID order', () {
    expect(rupiah(125000), 'Rp125.000');
    expect(rupiah(null), 'Rp0');
    expect(newOrderId(), matches(RegExp(r'^RKZ-[0-9]{10}$')));
    expect(newUuid(), matches(RegExp(r'^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$')));
  });

  test('transaksi yang hasilnya tidak diketahui diberi peringatan', () async {
    Api.client = MockClient((_) async => http.Response('gagal', 502));
    try {
      await Api.post('otp', {});
      fail('harus melempar');
    } catch (error) {
      expect(payError(error), contains('Cek Riwayat'));
    }
  });

  testWidgets('beranda', (tester) async {
    await show(tester, DashboardPage(onOpenTab: (_) {}));
    expect(find.text('Rp125.000'), findsOneWidget);
    expect(find.text('Halo, Pembeli Uji'), findsOneWidget);
  });

  testWidgets('akun, riwayat, dan deposit tampil', (tester) async {
    await show(tester, const AccountPage());
    expect(find.text('uji@example.com'), findsOneWidget);
    await show(tester, const HistoryPage());
    expect(find.text('Password: rahasia'), findsOneWidget);
    await show(tester, const DepositPage());
    expect(find.text('Buat tagihan'), findsOneWidget);
    await tester.pumpWidget(const SizedBox());
  });

  testWidgets('NOKOS: pilih server, negara, layanan, lalu beli', (tester) async {
    await show(tester, const NokosPage());
    await tester.tap(find.byType(DropdownButtonFormField<String>));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Server 1').last);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Negara'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Indonesia'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Layanan'));
    await tester.pumpAndSettle();
    await tester.tap(find.textContaining('WhatsApp · Rp6.000'));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('Beli nomor'));
    await tester.tap(find.text('Beli nomor'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Beli'));
    await tester.pumpAndSettle();
    expect(posted['otp']?['action'], 'order');
    expect(posted['otp']?['server'], '1');
    expect(posted['otp']?['country'], '6');
    expect(posted['otp']?['services'], ['wa|x|y']);
    expect(posted['otp']?['price'], 6000);
    await tester.pumpWidget(const SizedBox());
  });

  testWidgets('toko dan halaman produk tampil', (tester) async {
    await show(tester, StorePage(onOpenTab: (_) {}));
    expect(find.textContaining('Top Up Game'), findsOneWidget);
    await show(tester, const LicensePage(product: 'SYAM', plans: syamPlans, custom: 'Member Custom {n} Hari'));
    expect(find.text('Rp15.000'), findsOneWidget);
    await show(tester, const WaPage());
    await show(tester, const GamePage());
    expect(find.textContaining('Mobile Legends'), findsOneWidget);
    await show(tester, const GameOrderPage(gameKey: 'ml', name: 'Mobile Legends', items: [
      {'item_name': '86 Diamond', 'price': 22000}
    ]));
    expect(find.text('Zone ID'), findsOneWidget);
  });
}
