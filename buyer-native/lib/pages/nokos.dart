import 'dart:async';

import 'package:flutter/material.dart';

import '../api.dart';
import '../ui.dart';

class Choice {
  const Choice(this.value, this.label, [this.price = 0]);
  final String value;
  final String label;
  final int price;
}

/// Satu kolom: ketuk untuk membuka daftar, ketik untuk mencari.
class PickField extends StatelessWidget {
  const PickField({
    super.key,
    required this.label,
    required this.hint,
    required this.items,
    required this.chosen,
    required this.onChanged,
    this.max = 1,
  });
  final String label;
  final String hint;
  final List<Choice> items;
  final List<Choice> chosen;
  final ValueChanged<List<Choice>> onChanged;
  final int max;

  @override
  Widget build(BuildContext context) {
    final enabled = items.isNotEmpty;
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: InkWell(
        onTap: !enabled
            ? null
            : () async {
                final picked = await showModalBottomSheet<List<Choice>>(
                  context: context,
                  isScrollControlled: true,
                  backgroundColor: cream,
                  builder: (_) => _PickSheet(title: label, items: items, chosen: chosen, max: max),
                );
                if (picked != null) onChanged(picked);
              },
        child: InputDecorator(
          decoration: InputDecoration(labelText: label, suffixIcon: const Icon(Icons.expand_more), enabled: enabled),
          child: Text(chosen.isEmpty ? hint : chosen.map((c) => c.label).join(', ')),
        ),
      ),
    );
  }
}

class _PickSheet extends StatefulWidget {
  const _PickSheet({required this.title, required this.items, required this.chosen, required this.max});
  final String title;
  final List<Choice> items;
  final List<Choice> chosen;
  final int max;
  @override
  State<_PickSheet> createState() => _PickSheetState();
}

class _PickSheetState extends State<_PickSheet> {
  late final List<Choice> _chosen = [...widget.chosen];
  String _term = '';

  void _tap(Choice item) {
    if (widget.max == 1) {
      Navigator.pop(context, [item]);
      return;
    }
    setState(() {
      if (!_chosen.remove(item) && _chosen.length < widget.max) _chosen.add(item);
    });
  }

  @override
  Widget build(BuildContext context) {
    final found = widget.items.where((i) => i.label.toLowerCase().contains(_term)).toList();
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: SizedBox(
        height: MediaQuery.sizeOf(context).height * 0.7,
        child: Column(children: [
          Padding(
            padding: const EdgeInsets.all(16),
            child: TextField(
              autofocus: false,
              onChanged: (value) => setState(() => _term = value.trim().toLowerCase()),
              decoration: InputDecoration(labelText: 'Cari ${widget.title.toLowerCase()}', prefixIcon: const Icon(Icons.search)),
            ),
          ),
          Expanded(
            child: found.isEmpty
                ? const Center(child: Text('Tidak ditemukan'))
                : ListView.builder(
                    itemCount: found.length,
                    itemBuilder: (_, index) => ListTile(
                      title: Text(found[index].label),
                      trailing: _chosen.contains(found[index]) ? const Icon(Icons.check, color: blue) : null,
                      onTap: () => _tap(found[index]),
                    ),
                  ),
          ),
          if (widget.max > 1)
            Padding(
              padding: const EdgeInsets.all(16),
              child: SizedBox(
                width: double.infinity,
                child: FilledButton(onPressed: () => Navigator.pop(context, _chosen), child: const Text('Pakai pilihan ini')),
              ),
            ),
        ]),
      ),
    );
  }
}

class NokosPage extends StatefulWidget {
  const NokosPage({super.key});
  @override
  State<NokosPage> createState() => _NokosPageState();
}

class _NokosPageState extends State<NokosPage> {
  static const _noCountry = ['8', '9'];
  static const _status = {
    'ordering': 'Memesan',
    'pending': 'Menunggu OTP',
    'success': 'OTP diterima',
    'canceled': 'Dibatalkan, saldo kembali',
    'review': 'Sedang dicek admin',
  };

  String? _server;
  List<Choice> _countries = [];
  List<Choice> _services = [];
  List<Choice> _country = [];
  List<Choice> _service = [];
  String _hint = 'Pilih server dulu';
  String _message = '';
  Object? _balance;
  List<Map<String, dynamic>>? _orders;
  bool _buying = false;
  bool _refreshing = false;
  bool _syncing = false;
  int _load = 0;
  int _ticks = 0;
  Timer? _clock;

  bool get _needsCountry => !_noCountry.contains(_server);

  @override
  void initState() {
    super.initState();
    _refresh();
    _clock = Timer.periodic(const Duration(seconds: 1), (_) {
      if (!mounted || !_active) return;
      setState(() {});
      if (++_ticks % 5 == 0) _sync();
    });
  }

  @override
  void dispose() {
    _clock?.cancel();
    super.dispose();
  }

  DateTime? _expiry(Map<String, dynamic> order) => DateTime.tryParse('${order['expires_at'] ?? ''}');
  bool _alive(Map<String, dynamic> order) => _expiry(order)?.isAfter(DateTime.now()) ?? false;

  bool get _active => (_orders ?? []).any((o) =>
      o['status'] == 'ordering' || o['status'] == 'pending' || (o['status'] == 'success' && _alive(o)));

  Future<void> _refresh() async {
    if (_refreshing) return;
    _refreshing = true;
    try {
      final data = await Api.get('otp');
      if (mounted) {
        setState(() {
          _balance = data['balance'];
          _orders = asList(data['orders']);
        });
      }
    } catch (error) {
      if (mounted) setState(() => _message = 'Gagal memuat saldo/riwayat: $error');
    }
    _refreshing = false;
  }

  Future<void> _sync() async {
    if (_syncing) return;
    _syncing = true;
    try {
      await Api.get('otp', {'action': 'sync'});
    } catch (_) {}
    await _refresh();
    _syncing = false;
  }

  Future<void> _pickServer(String? server) async {
    final current = ++_load;
    setState(() {
      _server = server;
      _countries = [];
      _country = [];
      _services = [];
      _service = [];
      _message = '';
      _hint = 'Memuat...';
    });
    if (!_needsCountry) return _loadServices('');
    try {
      final data = await Api.get('otp', {'action': 'countries', 'server': server!});
      if (!mounted || current != _load) return;
      setState(() {
        _countries = asList(data['countries'])
            .where((c) => c['code'] != null)
            .map((c) => Choice('${c['code']}', '${c['flag'] ?? ''} ${c['name'] ?? c['code']}'.trim()))
            .toList();
        _hint = 'Pilih negara dulu';
        if (_countries.isEmpty) _message = 'Negara tidak tersedia.';
      });
    } catch (error) {
      if (mounted && current == _load) setState(() => _message = 'Gagal memuat negara: $error');
    }
  }

  Future<void> _loadServices(String country) async {
    final current = ++_load;
    setState(() {
      _services = [];
      _service = [];
      _message = '';
      _hint = 'Memuat...';
    });
    try {
      final data = await Api.get('otp', {'action': 'services', 'server': _server!, 'country': country});
      if (!mounted || current != _load) return;
      setState(() {
        _services = asList(data['services']).map((s) {
          final stock = s['stock'] == null ? '' : ' (stok ${s['stock']})';
          return Choice('${s['id']}', '${s['name'] ?? 'Layanan'} · ${rupiah(s['price'])}$stock', asInt(s['price']));
        }).toList();
        _hint = _services.isEmpty ? 'Stok kosong' : 'Ketuk untuk pilih atau cari';
      });
    } catch (error) {
      if (mounted && current == _load) setState(() => _message = 'Gagal memuat layanan: $error');
    }
  }

  bool get _canBuy =>
      !_buying && (_server == '9' ? _service.length >= 2 : _service.length == 1);

  Future<void> _buy() async {
    final picked = [..._service];
    final total = picked.fold<int>(0, (sum, item) => sum + item.price);
    setState(() => _buying = true);
    if (await confirm(context, 'Beli nomor',
        '${picked.map((c) => c.label).join(', ')}\n\nSaldo dipotong ${rupiah(total)}.', yes: 'Beli')) {
      try {
        await Api.post('otp', {
          'action': 'order',
          'id': newUuid(),
          'server': _server,
          'country': _country.isEmpty ? '' : _country.first.value,
          'services': picked.map((c) => c.value).toList(),
          'price': total,
        });
        _message = 'Nomor berhasil dipesan.';
      } catch (error) {
        _message = payError(error);
      }
      await _refresh();
    }
    if (mounted) setState(() => _buying = false);
  }

  Future<void> _action(String action, Object? id) async {
    try {
      await Api.post('otp', {'action': action, 'id': '$id'});
      _message = '';
    } catch (error) {
      _message = '$error';
    }
    await _refresh();
    if (mounted) setState(() {});
  }

  Widget _card(Map<String, dynamic> order) {
    String text(String key) => '${order[key] ?? ''}';
    final status = text('status');
    final expiry = _expiry(order);
    final left = expiry?.difference(DateTime.now()).inSeconds ?? 0;
    String two(int n) => n.toString().padLeft(2, '0');
    return Box(
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Title2('${text('service_name')} · ${text('country_name')}'),
        Note('Server ${text('server')}'),
        if (text('number').isNotEmpty)
          Text(text('number'), style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w900)),
        if (text('otp').isNotEmpty)
          Text(text('otp'), style: const TextStyle(fontSize: 30, fontWeight: FontWeight.w900, color: blue)),
        Note(text('sms_text')),
        Note('${_status[status] ?? status} · ${rupiah(order['price'])}'),
        if (expiry != null && (status == 'pending' || status == 'success'))
          Note(left > 0 ? 'Sisa waktu ${two(left ~/ 60)}:${two(left % 60)}' : 'Waktu habis', color: red),
        if (status == 'pending' && text('server') == '8')
          const Note('Masukkan nomor ini di WhatsApp sampai muncul layar "Gunakan ponsel lain", '
              'lalu tekan Minta kode (maksimal 5 menit setelah beli).'),
        Wrap(spacing: 8, runSpacing: 8, children: [
          if (text('number').isNotEmpty)
            OutlinedButton(onPressed: () => copyText(context, text('number')), child: const Text('Salin nomor')),
          if (text('otp').isNotEmpty)
            OutlinedButton(onPressed: () => copyText(context, text('otp')), child: const Text('Salin OTP')),
          if (status == 'pending' && text('server') == '8')
            OutlinedButton(onPressed: () => _action('request-code', order['id']), child: const Text('Minta kode')),
          if (status == 'pending')
            OutlinedButton(onPressed: () => _action('cancel', order['id']), child: const Text('Batalkan')),
          if (status == 'success' && _alive(order))
            OutlinedButton(onPressed: () => _action('resend', order['id']), child: const Text('Minta OTP lagi')),
        ]),
      ]),
    );
  }

  @override
  Widget build(BuildContext context) {
    return PageList(onRefresh: _sync, children: [
      Box(color: yellow, child: Title2('Saldo ${_balance == null ? '...' : rupiah(_balance)}')),
      Box(
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          DropdownButtonFormField<String>(
            initialValue: _server,
            decoration: const InputDecoration(labelText: 'Server'),
            items: [for (var i = 1; i <= 10; i++) DropdownMenuItem(value: '$i', child: Text('Server $i'))],
            onChanged: _pickServer,
          ),
          const SizedBox(height: 12),
          if (_server == '9') const Note('Pilih 2 sampai 3 layanan untuk satu nomor.'),
          if (_needsCountry)
            PickField(
              label: 'Negara',
              hint: _countries.isEmpty ? (_server == null ? 'Pilih server dulu' : 'Memuat...') : 'Ketuk untuk pilih atau cari',
              items: _countries,
              chosen: _country,
              onChanged: (value) {
                setState(() => _country = value);
                _loadServices(value.first.value);
              },
            ),
          PickField(
            label: 'Layanan',
            hint: _hint,
            items: _services,
            chosen: _service,
            max: _server == '9' ? 3 : 1,
            onChanged: (value) => setState(() => _service = value),
          ),
          FilledButton(onPressed: _canBuy ? _buy : null, child: Text(_buying ? 'Memproses...' : 'Beli nomor')),
          Note(_message, color: blue),
        ]),
      ),
      const Title2('Nomor saya'),
      if (_orders == null) const LinearProgressIndicator(),
      if (_orders != null && _orders!.isEmpty) const Box(child: Text('Belum ada pesanan.')),
      ...?_orders?.map(_card),
    ]);
  }
}
