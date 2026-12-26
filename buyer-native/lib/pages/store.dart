import 'package:flutter/material.dart';

import '../api.dart';
import '../ui.dart';

// Harga lisensi sama dengan public/store.html dan public/app.js.
// Server tetap menghitung harga sendiri untuk pembayaran saldo.
const adminWhatsApp = '6283839008764';
const adminTelegram = 'rakxzstr';

class Plan {
  const Plan(this.license, this.price);
  final String license;
  final int price;
}

const syamPlans = [
  Plan('Member 7 Hari', 15000),
  Plan('Member 14 Hari', 20000),
  Plan('Member 30 Hari', 25000),
  Plan('FULL UP (PERMANENT)', 40000),
];
const villainPlans = [
  Plan('MEMBER 7 HARI', 7000),
  Plan('MEMBER 14 HARI', 14000),
  Plan('MEMBER 30 HARI', 30000),
  Plan('FULL UP (PERMANEN)', 40000),
];
const vorcelightPlans = [Plan('Member 30 Hari', 10000), Plan('FULL UP PERMANEN', 20000)];

void _go(BuildContext context, Widget page) =>
    Navigator.push(context, MaterialPageRoute<void>(builder: (_) => page));

class _Screen extends StatelessWidget {
  const _Screen(this.title, this.children);
  final String title;
  final List<Widget> children;
  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: Text(title)),
        body: SafeArea(child: PageList(children: children)),
      );
}

Widget _menu(String title, String text, VoidCallback onTap) => Box(
      onTap: onTap,
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Title2('$title  →'), Note(text)]),
    );

class StorePage extends StatelessWidget {
  const StorePage({super.key, required this.onOpenTab});
  final void Function(int) onOpenTab;

  @override
  Widget build(BuildContext context) => PageList(children: [
        _menu('APK BUG', 'Lisensi SYAM, VORCELIGHT, dan VILLAIN CRASH', () => _go(context, const _ApkPage())),
        _menu('NOKOS', 'Nomor OTP berbagai aplikasi', () => onOpenTab(2)),
        _menu('Suntik Saluran WhatsApp', 'Pengikut untuk saluran WhatsApp', () => _go(context, const WaPage())),
        _menu('Top Up Game', 'Top up game favorit', () => _go(context, const GamePage())),
      ]);
}

class _ApkPage extends StatelessWidget {
  const _ApkPage();
  @override
  Widget build(BuildContext context) => _Screen('APK BUG', [
        _menu('SYAM', 'Pesan lewat chat admin',
            () => _go(context, const LicensePage(product: 'SYAM', plans: syamPlans, custom: 'Member Custom {n} Hari'))),
        _menu('VORCELIGHT', 'Bayar dengan saldo',
            () => _go(context, const LicensePage(product: 'VORCELIGHT', plans: vorcelightPlans, wallet: true))),
        _menu(
            'VILLAIN CRASH',
            'Pesan lewat chat admin',
            () => _go(context,
                const LicensePage(product: 'VILLAIN CRASH', plans: villainPlans, custom: 'MEMBER CUSTOM {n} HARI'))),
      ]);
}

class LicensePage extends StatefulWidget {
  const LicensePage({super.key, required this.product, required this.plans, this.custom, this.wallet = false});
  final String product;
  final List<Plan> plans;

  /// Nama lisensi custom, {n} diganti jumlah hari (Rp2.000 per hari).
  final String? custom;
  final bool wallet;
  @override
  State<LicensePage> createState() => _LicensePageState();
}

class _LicensePageState extends State<LicensePage> {
  final _username = TextEditingController();
  final _password = TextEditingController();
  Plan? _plan;
  double _days = 1;
  bool _busy = false;
  String _message = '';

  @override
  void dispose() {
    _username.dispose();
    _password.dispose();
    super.dispose();
  }

  bool get _valid {
    final user = _username.text.trim();
    final pass = _password.text;
    final space = RegExp(r'\s');
    String problem = '';
    if (_plan == null) {
      problem = 'Pilih paket dulu.';
    } else if (user.isEmpty || user.length > 80 || space.hasMatch(user)) {
      problem = 'Username wajib diisi tanpa spasi.';
    } else if (pass.length < 4 || pass.length > 120 || space.hasMatch(pass)) {
      problem = 'Password minimal 4 karakter tanpa spasi.';
    }
    setState(() => _message = problem);
    return problem.isEmpty;
  }

  void _chat(bool telegram) {
    if (!_valid) return;
    final text = Uri.encodeComponent([
      'Halo Admin RAKXZ STORE, saya ingin request pembuatan akun:',
      'Produk: ${widget.product}',
      'Username: ${_username.text.trim()}',
      'Password akun: ${_password.text}',
      'Lisensi: ${_plan!.license}',
      'Harga: ${rupiah(_plan!.price)}',
      'Mohon konfirmasi pembayaran dan proses pembuatan akun.',
    ].join('\n'));
    openLink(context,
        telegram ? 'https://t.me/$adminTelegram?text=$text' : 'https://wa.me/$adminWhatsApp?text=$text');
  }

  Future<void> _payWallet() async {
    if (!_valid) return;
    final plan = _plan!;
    final username = _username.text.trim();
    final password = _password.text;
    setState(() => _busy = true);
    if (await confirm(context, 'Bayar dengan saldo',
        '${widget.product} ${plan.license}\nSaldo dipotong ${rupiah(plan.price)}.', yes: 'Bayar')) {
      try {
        final r = await Api.post('create-vorcelight-wallet-order', {
          'orderId': newOrderId(),
          'license': plan.license,
          'username': username,
          'requestPassword': password,
        });
        _message = 'Pembayaran berhasil. ID ${r['orderId']}. Sisa saldo ${rupiah(r['balance'])}. '
            'Cek statusnya di Riwayat.';
        _plan = null;
      } catch (error) {
        _message = payError(error);
      }
    }
    if (mounted) setState(() => _busy = false);
  }

  @override
  Widget build(BuildContext context) {
    Widget tile(Plan plan) => Box(
          color: _plan?.license == plan.license ? yellow : paper,
          onTap: () => setState(() => _plan = plan),
          child: Row(children: [
            Expanded(child: Text(plan.license, style: const TextStyle(fontWeight: FontWeight.w700))),
            Text(rupiah(plan.price), style: const TextStyle(fontWeight: FontWeight.w900)),
          ]),
        );
    final custom = widget.custom == null
        ? null
        : Plan(widget.custom!.replaceFirst('{n}', '${_days.round()}'), _days.round() * 2000);

    return _Screen(widget.product, [
      ...widget.plans.map(tile),
      if (custom != null) ...[
        tile(custom),
        Slider(
          value: _days,
          min: 1,
          max: 30,
          divisions: 29,
          label: '${_days.round()} hari',
          onChanged: (value) => setState(() {
            _days = value;
            _plan = Plan(widget.custom!.replaceFirst('{n}', '${value.round()}'), value.round() * 2000);
          }),
        ),
      ],
      Box(
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          const Title2('Data akun yang diinginkan'),
          TextField(controller: _username, decoration: const InputDecoration(labelText: 'Username')),
          const SizedBox(height: 12),
          TextField(controller: _password, obscureText: true, decoration: const InputDecoration(labelText: 'Password')),
          Note(_message, color: blue),
          const SizedBox(height: 8),
          if (widget.wallet) ...[
            FilledButton(onPressed: _busy ? null : _payWallet, child: Text(_busy ? 'Memproses...' : 'Bayar dengan saldo')),
            const SizedBox(height: 10),
          ],
          OutlinedButton(onPressed: () => _chat(false), child: const Text('Chat WhatsApp admin')),
          const SizedBox(height: 10),
          OutlinedButton(onPressed: () => _chat(true), child: const Text('Chat Telegram admin')),
        ]),
      ),
    ]);
  }
}

class WaPage extends StatefulWidget {
  const WaPage({super.key});
  @override
  State<WaPage> createState() => _WaPageState();
}

class _WaPageState extends State<WaPage> {
  final _link = TextEditingController();
  final _quantity = TextEditingController();
  bool _busy = false;
  String _message = '';

  int get _count => int.tryParse(_quantity.text.trim()) ?? 0;
  bool get _countOk => _count >= 10 && _count <= 20000;

  @override
  void dispose() {
    _link.dispose();
    _quantity.dispose();
    super.dispose();
  }

  Future<void> _buy() async {
    final link = _link.text.trim();
    final quantity = _count;
    final url = Uri.tryParse(link);
    final valid = url != null &&
        ['http', 'https'].contains(url.scheme) &&
        ['whatsapp.com', 'www.whatsapp.com'].contains(url.host) &&
        url.path.startsWith('/channel/');
    if (!valid) {
      setState(() => _message = 'Masukkan link Saluran WhatsApp yang valid.');
      return;
    }
    setState(() => _busy = true);
    if (await confirm(context, 'Buat pesanan', '$quantity pengikut\nSaldo dipotong ${rupiah(quantity * 75)}.', yes: 'Bayar')) {
      try {
        final r = await Api.post('create-whatsapp-service-order', {'channelLink': link, 'quantity': quantity});
        _message = 'Pesanan ${r['orderId']} dibuat. Admin memprosesnya manual.';
        _quantity.clear();
      } catch (error) {
        _message = payError(error);
      }
    }
    if (mounted) setState(() => _busy = false);
  }

  @override
  Widget build(BuildContext context) => _Screen('Suntik Saluran', [
        Box(
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            TextField(controller: _link, decoration: const InputDecoration(labelText: 'Link saluran WhatsApp')),
            const SizedBox(height: 12),
            TextField(
              controller: _quantity,
              keyboardType: TextInputType.number,
              onChanged: (_) => setState(() {}),
              decoration: const InputDecoration(labelText: 'Jumlah (10 - 20000)'),
            ),
            Note('Total ${rupiah(_countOk ? _count * 75 : 0)} (Rp75 per pengikut)'),
            Note(_message, color: blue),
            FilledButton(onPressed: _busy || !_countOk ? null : _buy, child: Text(_busy ? 'Memproses...' : 'Bayar dengan saldo')),
          ]),
        ),
      ]);
}

class GamePage extends StatefulWidget {
  const GamePage({super.key});
  @override
  State<GamePage> createState() => _GamePageState();
}

class _GamePageState extends State<GamePage> {
  List<Map<String, dynamic>>? _items;
  String _error = '';

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final data = await Api.get('get-game-topup-catalog');
      if (mounted) setState(() => _items = asList(data['items']));
    } catch (error) {
      if (mounted) setState(() => _error = '$error');
    }
  }

  @override
  Widget build(BuildContext context) {
    final games = <String, String>{for (final i in _items ?? []) '${i['game_key']}': '${i['game_name']}'};
    return _Screen('Top Up Game', [
      if (_items == null && _error.isEmpty) const LinearProgressIndicator(),
      Note(_error, color: red),
      if (_items != null && games.isEmpty) const Box(child: Text('Belum ada nominal game yang tersedia.')),
      for (final game in games.entries)
        _menu(
          game.value,
          'Pilih nominal',
          () => _go(context,
              GameOrderPage(gameKey: game.key, name: game.value, items: _items!.where((i) => i['game_key'] == game.key).toList())),
        ),
    ]);
  }
}

class GameOrderPage extends StatefulWidget {
  const GameOrderPage({super.key, required this.gameKey, required this.name, required this.items});
  final String gameKey;
  final String name;
  final List<Map<String, dynamic>> items;
  @override
  State<GameOrderPage> createState() => _GameOrderPageState();
}

class _GameOrderPageState extends State<GameOrderPage> {
  final _account = TextEditingController();
  final _zone = TextEditingController();
  Map<String, dynamic>? _item;
  bool _busy = false;
  String _message = '';

  @override
  void dispose() {
    _account.dispose();
    _zone.dispose();
    super.dispose();
  }

  Future<void> _buy() async {
    final item = _item!;
    final account = _account.text.trim();
    final zone = _zone.text.trim();
    final ml = widget.gameKey == 'ml';
    final id = ml ? '$account (Zone ID: $zone)' : account;
    if (account.length < 3 || id.length > 80) {
      setState(() => _message = 'Masukkan ID akun game yang valid.');
      return;
    }
    if (ml && zone.isEmpty) {
      setState(() => _message = 'Zone ID wajib diisi untuk Mobile Legends.');
      return;
    }
    setState(() => _busy = true);
    if (await confirm(context, 'Bayar dengan saldo',
        '${widget.name} ${item['item_name']}\nID: $id\nSaldo dipotong ${rupiah(item['price'])}.', yes: 'Bayar')) {
      try {
        final r = await Api.post('create-game-topup-order', {
          'orderId': newOrderId(),
          'gameKey': widget.gameKey,
          'itemName': item['item_name'],
          'gameAccountId': id,
        });
        _message = 'Pesanan ${r['orderId']} dibuat. Admin memprosesnya manual.';
        _item = null;
      } catch (error) {
        _message = payError(error);
      }
    }
    if (mounted) setState(() => _busy = false);
  }

  @override
  Widget build(BuildContext context) => _Screen(widget.name, [
        Box(
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            TextField(controller: _account, decoration: const InputDecoration(labelText: 'ID akun game')),
            if (widget.gameKey == 'ml') ...[
              const SizedBox(height: 12),
              TextField(controller: _zone, decoration: const InputDecoration(labelText: 'Zone ID')),
            ],
            Note(_message, color: blue),
            const SizedBox(height: 8),
            FilledButton(
              onPressed: _busy || _item == null ? null : _buy,
              child: Text(_busy ? 'Memproses...' : _item == null ? 'Pilih nominal di bawah' : 'Bayar ${rupiah(_item!['price'])}'),
            ),
          ]),
        ),
        for (final item in widget.items)
          Box(
            color: identical(_item, item) ? yellow : paper,
            onTap: () => setState(() => _item = item),
            child: Row(children: [
              Expanded(child: Text('${item['item_name']}')),
              const SizedBox(width: 8),
              Text(rupiah(item['price']), style: const TextStyle(fontWeight: FontWeight.w900)),
            ]),
          ),
      ]);
}
