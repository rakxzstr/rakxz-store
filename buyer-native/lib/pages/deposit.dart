import 'dart:async';

import 'package:flutter/material.dart';

import '../api.dart';
import '../ui.dart';

class DepositPage extends StatefulWidget {
  const DepositPage({super.key});
  @override
  State<DepositPage> createState() => _DepositPageState();
}

class _Bill {
  _Bill(this.id, this.total, this.qris, this.payUrl, this.expires);
  final String id;
  final Object? total;
  final String qris;
  final String payUrl;
  final DateTime? expires;
}

class _DepositPageState extends State<DepositPage> {
  final _amount = TextEditingController();
  _Bill? _bill;
  bool _busy = true;
  bool _checking = false;
  String _message = '';
  Timer? _clock;
  int _ticks = 0;

  @override
  void initState() {
    super.initState();
    _restore();
    // Hitung mundur tiap detik; status dicek tiap 15 detik seperti di website.
    _clock = Timer.periodic(const Duration(seconds: 1), (_) {
      if (_bill == null || !mounted) return;
      setState(() {});
      if (++_ticks % 15 == 0) _check();
    });
  }

  @override
  void dispose() {
    _clock?.cancel();
    _amount.dispose();
    super.dispose();
  }

  DateTime? _time(Object? value) {
    final number = num.tryParse('${value ?? ''}');
    if (number != null) {
      return DateTime.fromMillisecondsSinceEpoch((number < 100000000000 ? number * 1000 : number).toInt());
    }
    return DateTime.tryParse('${value ?? ''}');
  }

  Future<void> _restore() async {
    try {
      final data = await Api.get('wallet-deposit-history');
      final pending = asList(data['deposits']).where((d) => d['status'] == 'pending');
      if (pending.isNotEmpty) {
        final d = pending.first;
        _bill = _Bill('${d['deposit_id']}', d['payment_total'], '${d['qris_image'] ?? ''}',
            '${d['payment_url'] ?? ''}', _time(d['expires_at']));
        _message = 'Tagihan sebelumnya masih aktif.';
        _check();
      }
    } catch (error) {
      _message = '$error';
    }
    if (mounted) setState(() => _busy = false);
  }

  Future<void> _create() async {
    final amount = int.tryParse(_amount.text.replaceAll('.', '').trim()) ?? 0;
    if (amount < 1000 || amount > 10000000) {
      setState(() => _message = 'Nominal minimal Rp1.000 dan maksimal Rp10.000.000.');
      return;
    }
    setState(() {
      _busy = true;
      _message = '';
    });
    try {
      final r = await Api.post('create-wallet-deposit', {'amount': amount});
      _bill = _Bill('${r['depositId']}', r['total'], '${r['qrisImage'] ?? ''}', '${r['payUrl'] ?? ''}',
          _time(r['expiresAt']));
      _message = 'Tagihan dibuat. Status diperiksa otomatis.';
    } catch (error) {
      _message = error is ApiException && error.uncertain
          ? '${error.message} Tutup lalu buka lagi halaman ini untuk melihat tagihan.'
          : '$error';
    }
    if (mounted) setState(() => _busy = false);
  }

  void _finish(String message) {
    if (!mounted) return;
    setState(() {
      _bill = null;
      _message = message;
    });
  }

  Future<void> _check() async {
    final bill = _bill;
    if (bill == null || _checking) return;
    _checking = true;
    try {
      final r = await Api.get('wallet-deposit-status', {'depositId': bill.id});
      if (r['status'] == 'paid') {
        _finish('Pembayaran berhasil. Saldo sudah ditambahkan.');
      } else if (r['status'] != 'pending') {
        _finish('Tagihan sudah tidak berlaku. Silakan buat yang baru.');
      }
    } catch (_) {
      // Dicoba lagi pada putaran berikutnya.
    }
    _checking = false;
  }

  Future<void> _cancel() async {
    final bill = _bill;
    if (bill == null) return;
    if (!await confirm(context, 'Batalkan tagihan', 'Pastikan Anda belum membayar tagihan ini.')) return;
    setState(() => _busy = true);
    try {
      final r = await Api.post('cancel-wallet-deposit', {'depositId': bill.id});
      _finish(r['status'] == 'paid'
          ? 'Tagihan ternyata sudah dibayar. Saldo sudah ditambahkan.'
          : 'Tagihan dibatalkan.');
    } catch (error) {
      _message = error is ApiException && error.status == 404
          ? 'Pembatalan belum aktif di server. Tagihan akan kedaluwarsa sendiri kalau tidak dibayar.'
          : '$error';
    }
    if (mounted) setState(() => _busy = false);
  }

  @override
  Widget build(BuildContext context) {
    final bill = _bill;
    final left = bill?.expires?.difference(DateTime.now());
    String two(int n) => n.toString().padLeft(2, '0');
    return Scaffold(
      appBar: AppBar(title: const Text('Deposit QRIS')),
      body: SafeArea(
        child: PageList(children: [
          if (_busy) const LinearProgressIndicator(),
          if (bill == null)
            Box(
              child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                const Title2('Isi saldo'),
                TextField(
                  controller: _amount,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(labelText: 'Nominal (Rp)', hintText: '10000'),
                ),
                const SizedBox(height: 12),
                FilledButton(onPressed: _busy ? null : _create, child: const Text('Buat tagihan')),
              ]),
            )
          else
            Box(
              child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                const Note('Bayar tepat sejumlah'),
                Text(rupiah(bill.total), style: const TextStyle(fontSize: 30, fontWeight: FontWeight.w900)),
                if (left != null)
                  Note(left.isNegative
                      ? 'Waktu habis, memeriksa status...'
                      : 'Sisa waktu ${two(left.inHours)}:${two(left.inMinutes % 60)}:${two(left.inSeconds % 60)}'),
                if (bill.qris.isNotEmpty)
                  Image.network(
                    bill.qris,
                    height: 260,
                    errorBuilder: (_, __, ___) => const Note('QR gagal dimuat. Buka halaman pembayaran.'),
                  ),
                Note('ID Deposit: ${bill.id}'),
                if (bill.payUrl.isNotEmpty)
                  FilledButton(
                    onPressed: () => openLink(context, bill.payUrl),
                    child: const Text('Buka halaman pembayaran'),
                  ),
                const SizedBox(height: 10),
                OutlinedButton(onPressed: _check, child: const Text('Cek status')),
                const SizedBox(height: 10),
                OutlinedButton(onPressed: _busy ? null : _cancel, child: const Text('Batalkan tagihan')),
              ]),
            ),
          Note(_message, color: blue),
        ]),
      ),
    );
  }
}
