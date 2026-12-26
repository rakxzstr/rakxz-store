import 'package:flutter/material.dart';

import '../api.dart';
import '../ui.dart';

class HistoryPage extends StatefulWidget {
  const HistoryPage({super.key});
  @override
  State<HistoryPage> createState() => _HistoryPageState();
}

class _HistoryPageState extends State<HistoryPage> {
  List<Map<String, dynamic>>? _orders;
  List<Map<String, dynamic>> _deposits = [];
  String _error = '';

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final results = await Future.wait([Api.get('order-history'), Api.get('wallet-deposit-history')]);
      if (mounted) {
        setState(() {
          _orders = asList(results[0]['orders']);
          _deposits = asList(results[1]['deposits']);
          _error = '';
        });
      }
    } catch (error) {
      if (mounted) setState(() => _error = '$error');
    }
  }

  Widget _order(Map<String, dynamic> order) {
    String text(String key) => '${order[key] ?? ''}';
    Widget copyable(String label, String key) => text(key).isEmpty
        ? const SizedBox.shrink()
        : Row(children: [
            Expanded(child: Text('$label: ${text(key)}')),
            IconButton(
              tooltip: 'Salin $label',
              icon: const Icon(Icons.copy, size: 18),
              onPressed: () => copyText(context, text(key)),
            ),
          ]);
    final rejected = text('status') == 'Ditolak';
    return Box(
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Title2([text('product'), text('license')].where((v) => v.isNotEmpty).join(' · ')),
        Note('${text('order_id')} · ${dateText(order['created_at'])}'),
        Text(rupiah(order['price']), style: const TextStyle(fontWeight: FontWeight.w800)),
        Note(text('status').isEmpty ? 'Menunggu' : text('status'), color: rejected ? red : blue),
        if (rejected) Note(text('rejection_reason'), color: red),
        copyable('Username', 'username'),
        copyable('Password', 'request_password'),
        copyable('Nomor', 'nokos_number'),
        copyable('Kode', 'nokos_code'),
      ]),
    );
  }

  @override
  Widget build(BuildContext context) {
    const depositStatus = {'paid': 'Berhasil', 'pending': 'Menunggu pembayaran', 'expired': 'Kedaluwarsa', 'cancelled': 'Dibatalkan'};
    return PageList(onRefresh: _load, children: [
      if (_orders == null && _error.isEmpty) const LinearProgressIndicator(),
      Note(_error, color: red),
      if (_error.isNotEmpty) OutlinedButton(onPressed: _load, child: const Text('Coba lagi')),
      if (_orders != null) ...[
        const Title2('Pesanan'),
        const Note('Pesanan NOKOS otomatis ada di tab NOKOS.'),
        if (_orders!.isEmpty) const Box(child: Text('Belum ada pesanan.')),
        ..._orders!.map(_order),
        const Title2('Deposit'),
        if (_deposits.isEmpty) const Box(child: Text('Belum ada deposit.')),
        ..._deposits.map((d) => Box(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Title2(rupiah(d['amount'])),
                Note('${d['deposit_id']} · ${dateText(d['created_at'])}'),
                Note(depositStatus[d['status']] ?? '${d['status']}', color: d['status'] == 'paid' ? green : muted),
              ]),
            )),
      ],
    ]);
  }
}
