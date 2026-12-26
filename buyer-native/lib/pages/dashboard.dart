import 'package:flutter/material.dart';

import '../api.dart';
import '../ui.dart';
import 'deposit.dart';
import 'islamic.dart';
import 'tools.dart';

class DashboardPage extends StatefulWidget {
  const DashboardPage({super.key, required this.onOpenTab});
  final void Function(int) onOpenTab;
  @override
  State<DashboardPage> createState() => _DashboardPageState();
}

class _DashboardPageState extends State<DashboardPage> {
  Map<String, dynamic>? _data;
  String _error = '';

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final data = await Api.get('buyer-dashboard');
      if (mounted) {
        setState(() {
          _data = data;
          _error = '';
        });
      }
    } catch (error) {
      if (mounted) setState(() => _error = '$error');
    }
  }

  @override
  Widget build(BuildContext context) {
    final user = (_data?['user'] as Map<String, dynamic>?) ?? {};
    final name = ['display_name', 'username', 'email']
        .map((key) => '${user[key] ?? ''}')
        .firstWhere((value) => value.isNotEmpty, orElse: () => 'Pengguna');
    final open = (_data?['store'] as Map<String, dynamic>?)?['isOpen'] == true;

    return PageList(onRefresh: _load, children: [
      if (_data == null && _error.isEmpty) const LinearProgressIndicator(),
      Note(_error, color: red),
      if (_error.isNotEmpty) OutlinedButton(onPressed: _load, child: const Text('Coba lagi')),
      if (_data != null) ...[
        Title2('Halo, $name'),
        Box(
          color: yellow,
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const Text('Saldo wallet', style: TextStyle(fontWeight: FontWeight.w700, color: ink)),
            Text(rupiah(_data!['balance']),
                style: const TextStyle(fontSize: 32, fontWeight: FontWeight.w900, color: ink)),
            const SizedBox(height: 10),
            FilledButton.icon(
              onPressed: () async {
                await Navigator.push(context, MaterialPageRoute<void>(builder: (_) => const DepositPage()));
                _load();
              },
              icon: const Icon(Icons.qr_code_2),
              label: const Text('Deposit QRIS'),
            ),
          ]),
        ),
        Box(
          onTap: () => widget.onOpenTab(3),
          child: Text('${asInt(_data!['orderCount'])} pesanan · lihat riwayat',
              style: const TextStyle(fontWeight: FontWeight.w700)),
        ),
        Box(
          child: Row(children: [
            Icon(Icons.circle, size: 14, color: open ? green : red),
            const SizedBox(width: 10),
            Expanded(child: Text(open ? 'Toko sedang buka.' : 'Toko sedang tutup.')),
          ]),
        ),
        Box(onTap: () => widget.onOpenTab(1), child: const Title2('Belanja produk  →')),
        Box(onTap: () => widget.onOpenTab(2), child: const Title2('Beli nomor OTP (NOKOS)  →')),
        Box(
          onTap: () => Navigator.push(context, MaterialPageRoute<void>(builder: (_) => const ToolsPage())),
          child: const Title2('Tools  →'),
        ),
        Box(
          onTap: () => Navigator.push(context, MaterialPageRoute<void>(builder: (_) => const IslamicPage())),
          child: const Title2('Tools Islami  →'),
        ),
      ],
    ]);
  }
}
