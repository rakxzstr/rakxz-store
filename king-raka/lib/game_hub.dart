import 'package:flutter/material.dart';
import 'game_play.dart';

const Color _ink = Color(0xFF263746);
const Color _gold = Color(0xFFD5A52E);
const Color _paper = Color(0xFFFFF8E9);

class GameHubPage extends StatelessWidget {
  final void Function(BuildContext context, bool vsBot, int level) onOpenChess;
  const GameHubPage({super.key, required this.onOpenChess});

  static const games = <_GameInfo>[
    _GameInfo('Catur', 'Strategi klasik di atas papan', Icons.grid_4x4_rounded, '2 pemain', Color(0xFFD9A52E), 2),
    _GameInfo('Karambol', 'Bidik dan masukkan koin ke lubang', Icons.circle_outlined, '2–4 pemain', Color(0xFF319C78), 4),
    _GameInfo('UNO', 'Kartu warna dan kartu aksi', Icons.style_rounded, '2–10 pemain', Color(0xFFE45C55), 10),
    _GameInfo('Gapleh', 'Susun domino sampai habis', Icons.extension_rounded, '2–4 pemain', Color(0xFF4387CE), 4),
    _GameInfo('Remi Bebas', 'Susun set dan urutan kartu', Icons.style_rounded, '2–10 pemain', Color(0xFF9470C7), 10),
  ];

  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: _paper,
    body: Container(
      decoration: const BoxDecoration(gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [Color(0xFFFFFDF7), Color(0xFFF7EBD4)])),
      child: SafeArea(child: Center(child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 560),
        child: CustomScrollView(physics: const BouncingScrollPhysics(), slivers: [
          SliverPadding(padding: const EdgeInsets.fromLTRB(20, 18, 20, 30), sliver: SliverList(delegate: SliverChildListDelegate([
            Row(children: [
              Container(width: 48, height: 48, decoration: BoxDecoration(color: _gold.withOpacity(.15), borderRadius: BorderRadius.circular(16), border: Border.all(color: _gold.withOpacity(.4))), child: const Icon(Icons.workspace_premium_rounded, color: _gold, size: 29)),
              const SizedBox(width: 12),
              const Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text('KING RAKA', style: TextStyle(color: _ink, fontSize: 22, fontWeight: FontWeight.w900, letterSpacing: 2)),
                Text('GAME ARENA', style: TextStyle(color: Color(0xFF9A7A3B), fontSize: 9, fontWeight: FontWeight.w900, letterSpacing: 2.5)),
              ])),
              Container(padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8), decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(30), border: Border.all(color: const Color(0xFFE9DFC9))), child: const Row(children: [Icon(Icons.wifi_off_rounded, size: 12, color: _gold), SizedBox(width: 5), Text('OFFLINE READY', style: TextStyle(color: _ink, fontWeight: FontWeight.w900, fontSize: 8))])),
            ]),
            const SizedBox(height: 22),
            Container(
              padding: const EdgeInsets.all(22),
              decoration: BoxDecoration(borderRadius: BorderRadius.circular(27), gradient: const LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [Color(0xFFFFE7A6), Color(0xFFFFF5D9), Color(0xFFFFFFFF)]), border: Border.all(color: const Color(0xFFE8C76F)), boxShadow: const [BoxShadow(color: Color(0x1CD1A83A), blurRadius: 22, offset: Offset(0, 10))]),
              child: Stack(children: [
                Positioned(right: -6, top: -12, child: Icon(Icons.auto_awesome_rounded, size: 105, color: _gold.withOpacity(.13))),
                Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Container(padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6), decoration: BoxDecoration(color: Colors.white.withOpacity(.75), borderRadius: BorderRadius.circular(30)), child: const Text('5 PERMAINAN · SATU ARENA', style: TextStyle(color: Color(0xFF96701F), fontSize: 8, letterSpacing: 1.2, fontWeight: FontWeight.w900))),
                  const SizedBox(height: 15),
                  const Text('Pilih permainan.\nAjak teman bertanding.', style: TextStyle(fontSize: 27, height: 1.12, fontWeight: FontWeight.w900, color: _ink)),
                  const SizedBox(height: 9),
                  const Text('Main melawan BOT atau bergantian bersama teman di satu perangkat.', style: TextStyle(fontSize: 11, height: 1.5, color: Color(0xFF65717A))),
                ]),
              ]),
            ),
            const SizedBox(height: 25),
            const Text('PILIH PERMAINAN', style: TextStyle(color: _ink, fontSize: 14, fontWeight: FontWeight.w900, letterSpacing: 1.5)),
            const SizedBox(height: 5),
            const Text('Ketuk salah satu game untuk mulai bermain.', style: TextStyle(color: Color(0xFF7D858A), fontSize: 11)),
            const SizedBox(height: 14),
            for (var i = 0; i < games.length; i++) ...[
              _GameTile(info: games[i], number: '0${i + 1}', onTap: () => _openModes(context, games[i])),
              if (i != games.length - 1) const SizedBox(height: 11),
            ],
            const SizedBox(height: 18),
            Container(padding: const EdgeInsets.all(14), decoration: BoxDecoration(color: Colors.white.withOpacity(.8), borderRadius: BorderRadius.circular(16), border: Border.all(color: const Color(0xFFE9DFC9))), child: const Row(children: [
              Icon(Icons.offline_bolt_rounded, color: Color(0xFFB88727), size: 22),
              SizedBox(width: 11),
              Expanded(child: Text('Mode BOT dan lokal bisa dimainkan tanpa koneksi internet. Multiplayer online belum diaktifkan.', style: TextStyle(fontSize: 10, height: 1.45, color: _ink))),
            ])),
            const SizedBox(height: 20),
            const Center(child: Text('KING RAKA  •  THINK SMART. PLAY BOLD.', style: TextStyle(fontSize: 8, letterSpacing: 1.4, color: Color(0xFF9B927F)))),
          ]))),
        ]),
      ))),
    ),
  );

  void _openModes(BuildContext context, _GameInfo game) {
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: _paper,
      showDragHandle: true,
      builder: (sheetContext) => Padding(
        padding: const EdgeInsets.fromLTRB(20, 5, 20, 26),
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Row(children: [
            Container(width: 48, height: 48, decoration: BoxDecoration(color: game.tint.withOpacity(.14), borderRadius: BorderRadius.circular(15)), child: Icon(game.icon, color: game.tint, size: 27)),
            const SizedBox(width: 12),
            Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(game.name.toUpperCase(), style: const TextStyle(color: _ink, fontWeight: FontWeight.w900, letterSpacing: 1.2, fontSize: 15)),
              Text(game.playersLabel, style: const TextStyle(color: Color(0xFF7A858B), fontSize: 10)),
            ])),
          ]),
          const SizedBox(height: 18),
          _ModeTile(icon: Icons.smart_toy_rounded, title: 'LAWAN BOT', detail: 'Bermain offline melawan komputer', onTap: () {
            Navigator.pop(sheetContext);
            if (game.name == 'Catur') {
              _chooseChessLevel(context);
            } else {
              _choosePlayerCount(context, game, true);
            }
          }),
          const SizedBox(height: 9),
          _ModeTile(icon: Icons.people_alt_rounded, title: 'MAIN LOKAL', detail: 'Bergantian menggunakan satu perangkat', onTap: () {
            Navigator.pop(sheetContext);
            if (game.name == 'Catur') {
              onOpenChess(context, false, 1);
            } else {
              _choosePlayerCount(context, game, false);
            }
          }),
          const SizedBox(height: 9),
          _ModeTile(icon: Icons.public_rounded, title: 'MAIN ONLINE', detail: 'Bermain dengan teman melalui internet', enabled: false, onTap: () {
            Navigator.pop(sheetContext);
            _showOnlineNotice(context);
          }),
        ]),
      ),
    );
  }

  void _chooseChessLevel(BuildContext context) {
    const levels = <(int, String, String)>[(1, 'PEMULA', 'Lawan santai'), (2, 'MENENGAH', 'Tantangan seimbang'), (3, 'MAHIR', 'Lawan lebih taktis'), (4, 'AHLI', 'Tantangan tertinggi')];
    showModalBottomSheet<void>(context: context, backgroundColor: _paper, showDragHandle: true, builder: (sheet) => Padding(
      padding: const EdgeInsets.fromLTRB(20, 5, 20, 25),
      child: Column(mainAxisSize: MainAxisSize.min, children: [
        const Text('PILIH LEVEL KOMPUTER', style: TextStyle(color: _ink, fontWeight: FontWeight.w900, letterSpacing: 1)),
        const SizedBox(height: 12),
        for (final level in levels) Padding(padding: const EdgeInsets.only(bottom: 8), child: _ModeTile(icon: Icons.smart_toy_rounded, title: level.$2, detail: level.$3, onTap: () { Navigator.pop(sheet); onOpenChess(context, true, level.$1); })),
      ]),
    ));
  }

  void _choosePlayerCount(BuildContext context, _GameInfo game, bool bot) {
    var count = 2;
    showModalBottomSheet<void>(context: context, backgroundColor: _paper, showDragHandle: true, builder: (sheet) => StatefulBuilder(builder: (context, update) => Padding(
      padding: const EdgeInsets.fromLTRB(20, 8, 20, 26),
      child: Column(mainAxisSize: MainAxisSize.min, children: [
        Text(bot ? 'JUMLAH PEMAIN (BOT)' : 'JUMLAH PEMAIN LOKAL', style: const TextStyle(color: _ink, fontWeight: FontWeight.w900, letterSpacing: 1)),
        const SizedBox(height: 6),
        Text('Maksimal ${game.maxPlayers} pemain termasuk kamu.', style: const TextStyle(color: Color(0xFF77818A), fontSize: 11)),
        const SizedBox(height: 15),
        Wrap(spacing: 8, children: List.generate(game.maxPlayers - 1, (i) => ChoiceChip(label: Text('${i + 2}'), selected: count == i + 2, onSelected: (_) => update(() => count = i + 2)))),
        const SizedBox(height: 16),
        SizedBox(width: double.infinity, child: FilledButton(style: FilledButton.styleFrom(backgroundColor: _ink, foregroundColor: Colors.white), onPressed: () {
          Navigator.pop(sheet);
          Navigator.push(context, MaterialPageRoute(builder: (_) => GamePlayPage(game: game.name, vsBot: bot, players: count)));
        }, child: const Text('MULAI BERMAIN'))),
      ]),
    )));
  }

  void _showOnlineNotice(BuildContext context) {
    showDialog<void>(context: context, builder: (dialog) => AlertDialog(
      backgroundColor: _paper,
      title: const Text('MULTIPLAYER ONLINE', style: TextStyle(color: _ink, fontWeight: FontWeight.w900)),
      content: const Text('Mode online belum tersedia. Untuk sekarang, gunakan Lawan BOT atau Main Lokal agar bisa langsung bermain.'),
      actions: [TextButton(onPressed: () => Navigator.pop(dialog), child: const Text('MENGERTI'))],
    ));
  }
}

class _GameInfo {
  final String name, description, playersLabel;
  final IconData icon;
  final Color tint;
  final int maxPlayers;
  const _GameInfo(this.name, this.description, this.icon, this.playersLabel, this.tint, this.maxPlayers);
}

class _GameTile extends StatelessWidget {
  final _GameInfo info; final String number; final VoidCallback onTap;
  const _GameTile({required this.info, required this.number, required this.onTap});
  @override
  Widget build(BuildContext context) => Material(
    color: Colors.white,
    borderRadius: BorderRadius.circular(19),
    child: InkWell(borderRadius: BorderRadius.circular(19), onTap: onTap, child: Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(borderRadius: BorderRadius.circular(19), border: Border.all(color: info.tint.withOpacity(.2)), boxShadow: const [BoxShadow(color: Color(0x12000000), blurRadius: 12, offset: Offset(0, 5))]),
      child: Row(children: [
        Container(width: 57, height: 57, decoration: BoxDecoration(color: info.tint.withOpacity(.12), borderRadius: BorderRadius.circular(17), border: Border.all(color: info.tint.withOpacity(.22))), child: Icon(info.icon, color: info.tint, size: 30)),
        const SizedBox(width: 13),
        Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(info.name.toUpperCase(), style: const TextStyle(color: _ink, fontWeight: FontWeight.w900, letterSpacing: 1, fontSize: 13)),
          const SizedBox(height: 4),
          Text(info.description, style: const TextStyle(color: Color(0xFF7C858A), fontSize: 10)),
          const SizedBox(height: 6),
          Text(info.playersLabel, style: TextStyle(fontSize: 9, color: info.tint, fontWeight: FontWeight.w900)),
        ])),
        Text(number, style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w900, color: Color(0xFFD5D0C5))),
        const SizedBox(width: 7),
        const Icon(Icons.arrow_forward_ios_rounded, size: 13, color: _gold),
      ]),
    )),
  );
}

class _ModeTile extends StatelessWidget {
  final IconData icon; final String title, detail; final VoidCallback onTap; final bool enabled;
  const _ModeTile({required this.icon, required this.title, required this.detail, required this.onTap, this.enabled = true});
  @override
  Widget build(BuildContext context) => Material(
    color: Colors.white,
    borderRadius: BorderRadius.circular(15),
    child: InkWell(onTap: onTap, borderRadius: BorderRadius.circular(15), child: Padding(padding: const EdgeInsets.all(14), child: Row(children: [
      Icon(icon, color: enabled ? _gold : const Color(0xFFB6B3AC), size: 23),
      const SizedBox(width: 12),
      Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(title, style: const TextStyle(color: _ink, fontSize: 11, fontWeight: FontWeight.w900, letterSpacing: .8)),
        const SizedBox(height: 3),
        Text(detail, style: const TextStyle(color: Color(0xFF7B858A), fontSize: 9)),
      ])),
      Icon(enabled ? Icons.chevron_right_rounded : Icons.lock_outline_rounded, color: enabled ? _gold : const Color(0xFFB6B3AC)),
    ]))),
  );
}
