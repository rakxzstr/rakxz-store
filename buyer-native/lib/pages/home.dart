import 'package:flutter/material.dart';

import 'account.dart';
import 'dashboard.dart';
import 'history.dart';
import 'nokos.dart';
import 'store.dart';

class HomePage extends StatefulWidget {
  const HomePage({super.key});
  @override
  State<HomePage> createState() => _HomePageState();
}

class _HomePageState extends State<HomePage> {
  int _tab = 0;

  static const _titles = ['RAKXZ STORE', 'Toko', 'NOKOS', 'Riwayat', 'Akun'];

  void _open(int tab) => setState(() => _tab = tab);

  @override
  Widget build(BuildContext context) {
    // Tab dibuat ulang saat dibuka supaya saldo dan riwayat selalu terbaru.
    final page = switch (_tab) {
      0 => DashboardPage(onOpenTab: _open),
      1 => StorePage(onOpenTab: _open),
      2 => const NokosPage(),
      3 => const HistoryPage(),
      _ => const AccountPage(),
    };
    return PopScope(
      canPop: _tab == 0,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _open(0);
      },
      child: Scaffold(
        appBar: AppBar(title: Text(_titles[_tab])),
        body: page,
        bottomNavigationBar: NavigationBar(
          selectedIndex: _tab,
          onDestinationSelected: _open,
          destinations: const [
            NavigationDestination(icon: Icon(Icons.home_outlined), label: 'Beranda'),
            NavigationDestination(icon: Icon(Icons.storefront_outlined), label: 'Toko'),
            NavigationDestination(icon: Icon(Icons.sms_outlined), label: 'NOKOS'),
            NavigationDestination(icon: Icon(Icons.receipt_long_outlined), label: 'Riwayat'),
            NavigationDestination(icon: Icon(Icons.person_outline), label: 'Akun'),
          ],
        ),
      ),
    );
  }
}
