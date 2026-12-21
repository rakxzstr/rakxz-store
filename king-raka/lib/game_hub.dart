import 'package:flutter/material.dart';

const _gold = Color(0xFFE5B84B);
const _bg = Color(0xFF101820);
const _panel = Color(0xFF1B2935);

class GameHubPage extends StatelessWidget {
  const GameHubPage({super.key});

  static const _games = <_GameInfo>[
    _GameInfo('Catur', 'Strategi klasik di atas papan', Icons.grid_4x4_rounded, '2 pemain', Color(0xFFD9B56A)),
    _GameInfo('Karambol', 'Bidik koin dan masukkan ke lubang', Icons.circle_outlined, '1–4 pemain', Color(0xFF66C7A5)),
    _GameInfo('UNO', 'Kartu warna dan aksi seru', Icons.style_rounded, '2–10 pemain', Color(0xFFE66C65)),
    _GameInfo('Gapleh', 'Susun domino dan habiskan kartu', Icons.extension_rounded, '2–4 pemain', Color(0xFF78A9E8)),
    _GameInfo('Remi Bebas', 'Bentuk set dan urutan kartu', Icons playing_cards_rounded, '2–10 pemain', Color(0xFFB99AE8)),
  ];

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Container(
        decoration: const BoxDecoration(
          gradient: LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [Color(0xFF263B4B), _bg, Color(0xFF090F15)]),
        ),
        child: SafeArea(
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 560),
              child: CustomScrollView(
                physics: const BouncingScrollPhysics(),
                slivers: [
                  SliverPadding(
                    padding: const EdgeInsets.fromLTRB(20, 18, 20, 28),
                    sliver: SliverList(delegate: SliverChildListDelegate([
                      Row(children: [
                        Container(width: 46, height: 46, decoration: BoxDecoration(color: _gold.withOpacity(.13), borderRadius: BorderRadius.circular(15), border: Border.all(color: _gold.withOpacity(.45))), child: const Icon(Icons.workspace_premium_rounded, color: _gold, size: 28)),
                        const SizedBox(width: 12),
                        const Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                          Text('KING RAKA', style: TextStyle(fontSize: 21, fontWeight: FontWeight.w900, letterSpacing: 2.2, color: Color(0xFFFFE9AE))),
                          Text('GAME ARENA', style: TextStyle(fontSize: 9, letterSpacing: 2.4, color: Colors.white60, fontWeight: FontWeight.w800)),
                        ])),
                        const _ConnectionPill(),
                      ]),
                      const SizedBox(height: 25),
                      Container(
                        padding: const EdgeInsets.all(20),
                        decoration: BoxDecoration(borderRadius: BorderRadius.circular(25), gradient: const LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [Color(0xFF344E60), Color(0xFF192A37)]), border: Border.all(color: _gold.withOpacity(.3)), boxShadow: [BoxShadow(color: Colors.black.withOpacity(.2), blurRadius: 22, offset: const Offset(0, 10))]),
                        child: Stack(children: [
                          Positioned(right: -5, top: -14, child: Icon(Icons.auto_awesome_rounded, size: 112, color: Colors.white.withOpacity(.045))),
                          Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                            Container(padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6), decoration: BoxDecoration(color: _gold.withOpacity(.14), borderRadius: BorderRadius.circular(20)), child: const Text('LIMA PERMAINAN DALAM SATU APLIKASI', style: TextStyle(color: _gold, fontSize: 8, letterSpacing: 1, fontWeight: FontWeight.w900))),
                            const SizedBox(height: 14),
                            const Text('Pilih permainan.\nTantang temanmu.', style: TextStyle(fontSize: 27, height: 1.12, fontWeight: FontWeight.w900, color: Colors.white)),
                            const SizedBox(height: 9),
                            Text('Main sendiri melawan BOT, bergantian di satu perangkat, atau siapkan pertandingan online.', style: TextStyle(fontSize: 11, height: 1.5, color: Colors.white.withOpacity(.66))),
                          ]),
                        ]),
                      ),
                      const SizedBox(height: 25),
                      const Text('PILIH PERMAINAN', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w900, letterSpacing: 1.5)),
                      const SizedBox(height: 5),
                      Text('Pilih game untuk melihat mode bermain.', style: TextStyle(fontSize: 11, color: Colors.white.withOpacity(.52))),
                      const SizedBox(height: 14),
                      for (var i = 0; i < _games.length; i++) ...[
                        _GameTile(info: _games[i], number: '0${i + 1}', onTap: () => _openModes(context, _games[i])),
                        if (i != _games.length - 1) const SizedBox(height: 11),
                      ],
                      const SizedBox(height: 20),
                      Container(padding: const EdgeInsets.all(14), decoration: BoxDecoration(color: Colors.white.withOpacity(.045), borderRadius: BorderRadius.circular(16), border: Border.all(color: Colors.white.withOpacity(.07))), child: Row(children: [
                        const Icon(Icons.offline_bolt_rounded, color: _gold, size: 22),
                        const SizedBox(width: 11),
                        Expanded(child: Text('Mode BOT dan lokal dirancang agar tetap bisa dimainkan tanpa internet.', style: TextStyle(fontSize: 10, height: 1.45, color: Colors.white.withOpacity(.65)))),
                      ])),
                      const SizedBox(height: 22),
                      Center(child: Text('KING RAKA  •  THINK SMART. PLAY BOLD.', style: TextStyle(fontSize: 8, letterSpacing: 1.4, color: Colors.white.withOpacity(.3)))),
                    ])),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  void _openModes(BuildContext context, _GameInfo game) {
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: const Color(0xFF1B2935),
      showDragHandle: true,
      isScrollControlled: true,
      builder: (sheetContext) => Padding(
        padding: const EdgeInsets.fromLTRB(20, 5, 20, 28),
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Row(children: [
            Container(width: 48, height: 48, decoration: BoxDecoration(color: game.tint.withOpacity(.15), borderRadius: BorderRadius.circular(15)), child: Icon(game.icon, color: game.tint, size: 27)),
            const SizedBox(width: 12),
            Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(game.name.toUpperCase(), style: const TextStyle(fontWeight: FontWeight.w900, letterSpacing: 1.2, fontSize: 15)),
              Text(game.players, style: TextStyle(color: Colors.white.withOpacity(.5), fontSize: 10)),
            ])),
          ]),
          const SizedBox(height: 20),
          _ModeTile(icon: Icons.smart_toy_rounded, title: 'LAWAN BOT', detail: 'Bermain offline melawan komputer', onTap: () {
            Navigator.pop(sheetContext);
            if (game.name == 'Catur') Navigator.push(context, MaterialPageRoute(builder: (_) => const _ChessModeLauncher()));
            else _showComingSoon(context, game.name, 'Mode BOT');
          }),
          const SizedBox(height: 9),
          _ModeTile(icon: Icons.people_alt_rounded, title: 'MAIN LOKAL', detail: 'Bergantian menggunakan satu perangkat', onTap: () {
            Navigator.pop(sheetContext);
            if (game.name == 'Catur') Navigator.push(context, MaterialPageRoute(builder: (_) => const _ChessModeLauncher(local: true)));
            else _showComingSoon(context, game.name, 'Mode lokal');
          }),
          const SizedBox(height: 9),
          _ModeTile(icon: Icons.public_rounded, title: 'MAIN ONLINE', detail: 'Buat ruang atau gabung dengan kode teman', onTap: () {
            Navigator.pop(sheetContext);
            _showComingSoon(context, game.name, 'Multiplayer online');
          }),
        ]),
      ),
    );
  }

  void _showComingSoon(BuildContext context, String game, String mode) {
    showDialog<void>(context: context, builder: (dialogContext) => AlertDialog(
      backgroundColor: _panel,
      title: Text('$game · $mode', style: const TextStyle(fontWeight: FontWeight.w900)),
      content: const Text('Tampilan dan mode permainan sedang disiapkan. Fitur ini belum diaktifkan agar tidak menampilkan permainan yang belum benar-benar bisa dimainkan.'),
      actions: [TextButton(onPressed: () => Navigator.pop(dialogContext), child: const Text('MENGERTI', style: TextStyle(color: _gold)))],
    ));
  }
}

class _ChessModeLauncher extends StatelessWidget {
  final bool local;
  const _ChessModeLauncher({this.local = false});
  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: _bg,
    appBar: AppBar(backgroundColor: _bg, title: const Text('CATUR · PILIH MODE', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w900, letterSpacing: 1))),
    body: Padding(padding: const EdgeInsets.all(20), child: Column(children: [
      _ModeTile(icon: Icons.smart_toy_rounded, title: 'LAWAN BOT', detail: 'Pilih satu dari empat tingkat kesulitan', onTap: () {
        Navigator.pop(context);
        // The existing chess screen remains available from the original launcher.
        Navigator.push(context, MaterialPageRoute(builder: (_) => const _ChessInfoPage()));
      }),
      const SizedBox(height: 10),
      _ModeTile(icon: Icons.people_alt_rounded, title: 'DUA PEMAIN', detail: 'Dua pemain pada satu perangkat', onTap: () {
        Navigator.pop(context);
        Navigator.push(context, MaterialPageRoute(builder: (_) => const _ChessInfoPage()));
      }),
    ])),
  );
}

class _ChessInfoPage extends StatelessWidget {
  const _ChessInfoPage();
  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: _bg,
    appBar: AppBar(backgroundColor: _bg, title: const Text('CATUR')),
    body: Center(child: Padding(padding: const EdgeInsets.all(24), child: Column(mainAxisSize: MainAxisSize.min, children: [
      const Icon(Icons.construction_rounded, size: 44, color: _gold),
      const SizedBox(height: 12),
      const Text('Penghubung mode catur sedang disesuaikan.', textAlign: TextAlign.center, style: TextStyle(fontWeight: FontWeight.w800)),
      const SizedBox(height: 8),
      Text('Mode catur yang sudah ada tetap dipertahankan. Integrasi menu baru akan diselesaikan bersama tahap gameplay.', textAlign: TextAlign.center, style: TextStyle(fontSize: 11, color: Colors.white.withOpacity(.6))),
    ]))),
  );
}

class _GameInfo {
  final String name, description, players;
  final IconData icon;
  final Color tint;
  const _GameInfo(this.name, this.description, this.icon, this.players, this.tint);
}

class _GameTile extends StatelessWidget {
  final _GameInfo info;
  final String number;
  final VoidCallback onTap;
  const _GameTile({required this.info, required this.number, required this.onTap});
  @override
  Widget build(BuildContext context) => Material(
    color: _panel,
    borderRadius: BorderRadius.circular(19),
    child: InkWell(
      borderRadius: BorderRadius.circular(19),
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(borderRadius: BorderRadius.circular(19), border: Border.all(color: info.tint.withOpacity(.24)), boxShadow: [BoxShadow(color: Colors.black.withOpacity(.12), blurRadius: 13, offset: const Offset(0, 6))]),
        child: Row(children: [
          Container(width: 57, height: 57, decoration: BoxDecoration(gradient: LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [info.tint.withOpacity(.23), info.tint.withOpacity(.06)]), borderRadius: BorderRadius.circular(17), border: Border.all(color: info.tint.withOpacity(.3))), child: Icon(info.icon, color: info.tint, size: 30)),
          const SizedBox(width: 13),
          Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(info.name.toUpperCase(), style: const TextStyle(fontWeight: FontWeight.w900, letterSpacing: 1, fontSize: 13)),
            const SizedBox(height: 4),
            Text(info.description, style: TextStyle(fontSize: 10, color: Colors.white.withOpacity(.55))),
            const SizedBox(height: 6),
            Text(info.players, style: TextStyle(fontSize: 9, color: info.tint, fontWeight: FontWeight.w800)),
          ])),
          Text(number, style: TextStyle(fontSize: 11, fontWeight: FontWeight.w900, color: Colors.white.withOpacity(.23))),
          const SizedBox(width: 7),
          const Icon(Icons.arrow_forward_ios_rounded, size: 13, color: _gold),
        ]),
      ),
    ),
  );
}

class _ModeTile extends StatelessWidget {
  final IconData icon;
  final String title, detail;
  final VoidCallback onTap;
  const _ModeTile({required this.icon, required this.title, required this.detail, required this.onTap});
  @override
  Widget build(BuildContext context) => Material(
    color: const Color(0xFF263847),
    borderRadius: BorderRadius.circular(15),
    child: InkWell(
      borderRadius: BorderRadius.circular(15),
      onTap: onTap,
      child: Padding(padding: const EdgeInsets.all(14), child: Row(children: [
        Icon(icon, color: _gold, size: 23),
        const SizedBox(width: 12),
        Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(title, style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w900, letterSpacing: .8)),
          const SizedBox(height: 3),
          Text(detail, style: TextStyle(fontSize: 9, color: Colors.white.withOpacity(.55))),
        ])),
        const Icon(Icons.chevron_right_rounded, color: _gold),
      ])),
    ),
  );
}

class _ConnectionPill extends StatelessWidget {
  const _ConnectionPill();
  @override
  Widget build(BuildContext context) => Container(padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 7), decoration: BoxDecoration(color: Colors.white.withOpacity(.07), borderRadius: BorderRadius.circular(30)), child: const Row(children: [Icon(Icons.wifi_off_rounded, size: 12, color: _gold), SizedBox(width: 5), Text('GAME HUB', style: TextStyle(fontSize: 8, color: _gold, fontWeight: FontWeight.w900, letterSpacing: .7))]));
}
