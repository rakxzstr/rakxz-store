import 'dart:math';
import 'package:flutter/material.dart';

const Color _ink = Color(0xFF263746);
const Color _gold = Color(0xFFD5A52E);
const Color _cream = Color(0xFFFFF9EC);

class GamePlayPage extends StatefulWidget {
  final String game;
  final bool vsBot;
  final int players;
  const GamePlayPage({super.key, required this.game, required this.vsBot, required this.players});
  @override
  State<GamePlayPage> createState() => _GamePlayPageState();
}

class _GamePlayPageState extends State<GamePlayPage> {
  final Random _random = Random();
  int turn = 0;
  int score = 0;
  bool finished = false;
  String message = 'Giliran kamu';
  final List<List<String>> hands = [];
  final List<String> unoDiscard = [];
  final List<String> unoDeck = [];
  final List<_Domino> dominoHands = [];
  final List<_Domino> dominoChain = [];
  final List<_Card> remiDeck = [];
  final List<List<_Card>> remiHands = [];
  final List<_Card> remiDiscard = [];
  final Set<int> selected = {};
  int carromCoins = 9;
  int? carromTarget;
  int carromTurn = 0;

  @override
  void initState() {
    super.initState();
    _setup();
  }

  void _setup() {
    switch (widget.game) {
      case 'UNO': _setupUno(); break;
      case 'Gapleh': _setupDomino(); break;
      case 'Remi Bebas': _setupRemi(); break;
      case 'Karambol': carromCoins = 9; carromTarget = null; carromTurn = 0; break;
    }
  }

  int get _players => widget.players.clamp(2, widget.game == 'Karambol' ? 4 : widget.game == 'Gapleh' ? 4 : 10);
  String get _playerName => widget.vsBot ? (turn == 0 ? 'KAMU' : 'BOT ${turn}') : 'PEMAIN ${turn + 1}';
  int get _visiblePlayer => widget.vsBot ? 0 : turn;

  void _setupUno() {
    const colors = ['R', 'G', 'B', 'Y'];
    unoDeck.clear(); unoDiscard.clear(); hands.clear();
    for (final c in colors) {
      for (var n = 0; n <= 9; n++) { unoDeck.add('$c:$n'); if (n > 0) unoDeck.add('$c:$n'); }
      for (final a in ['+2', 'SKIP', 'REV']) { unoDeck.add('$c:$a'); unoDeck.add('$c:$a'); }
    }
    for (var i = 0; i < 4; i++) { unoDeck.add('W:WILD'); unoDeck.add('W:+4'); }
    unoDeck.shuffle(_random);
    for (var p = 0; p < _players; p++) { hands.add(List.generate(7, (_) => _drawUno())); }
    unoDiscard.add(_drawUno());
    while (unoDiscard.last.startsWith('W:')) { unoDeck.add(unoDiscard.removeLast()); unoDeck.shuffle(_random); unoDiscard.add(_drawUno()); }
    turn = 0;
  }

  String _drawUno() { if (unoDeck.isEmpty && unoDiscard.length > 1) { final top = unoDiscard.removeLast(); unoDeck.addAll(unoDiscard); unoDeck.shuffle(_random); unoDiscard..clear()..add(top); } return unoDeck.isEmpty ? 'R:0' : unoDeck.removeLast(); }
  String _unoColor(String card) => card.split(':').first;
  String _unoValue(String card) => card.split(':').last;
  bool _unoLegal(String card) { final top = unoDiscard.last; return _unoColor(card) == 'W' || _unoColor(top) == 'W' || _unoColor(card) == _unoColor(top) || _unoValue(card) == _unoValue(top); }

  void _unoPlay(int index) {
    if (finished || turn != 0 && widget.vsBot) return;
    final card = hands[turn][index];
    if (!_unoLegal(card)) { _say('Kartu itu belum cocok dengan kartu di meja.'); return; }
    setState(() {
      hands[turn].removeAt(index); unoDiscard.add(card);
      final value = _unoValue(card);
      if (hands[turn].isEmpty) { finished = true; message = '${widget.vsBot ? (turn == 0 ? 'KAMU' : 'BOT ${turn}') : 'PEMAIN ${turn + 1}'} MENANG!'; return; }
      if (value == '+2' || value == '+4') { final next = (turn + 1) % _players; hands[next].addAll(List.generate(value == '+2' ? 2 : 4, (_) => _drawUno())); }
      if (value == 'SKIP' || value == 'REV') { turn = (turn + 2) % _players; } else { turn = (turn + 1) % _players; }
      message = 'Kartu dimainkan. Giliran ${_playerName}.';
    });
    _runUnoBots();
  }

  void _unoDraw() {
    if (finished || turn != 0 && widget.vsBot) return;
    setState(() {
      final drawn = _drawUno();
      hands[turn].add(drawn);
      if (_unoLegal(drawn)) { message = 'Kartu cocok. Kamu boleh memainkannya sekarang.'; }
      else { turn = (turn + 1) % _players; message = 'Kartu tidak cocok. Giliran ${_playerName}.'; }
    });
    _runUnoBots();
  }

  void _runUnoBots() {
    if (!widget.vsBot || finished || turn == 0) return;
    Future.delayed(const Duration(milliseconds: 650), () {
      if (!mounted || finished) return;
      final hand = hands[turn];
      final index = hand.indexWhere(_unoLegal);
      if (index >= 0) {
        setState(() { final card = hand.removeAt(index); unoDiscard.add(card); if (hand.isEmpty) { finished = true; message = 'BOT $turn MENANG!'; } else { turn = (turn + 1) % _players; message = 'BOT memainkan kartu.'; } });
      } else {
        setState(() { hand.add(_drawUno()); turn = (turn + 1) % _players; message = 'BOT mengambil kartu.'; });
      }
      _runUnoBots();
    });
  }

  void _setupDomino() {
    dominoHands.clear(); dominoChain.clear();
    final tiles = <_Domino>[];
    for (var a = 0; a <= 6; a++) { for (var b = a; b <= 6; b++) { tiles.add(_Domino(a, b)); } }
    tiles.shuffle(_random);
    for (var p = 0; p < _players; p++) { dominoHands.addAll([]); }
    for (var p = 0; p < _players; p++) { /* dealt below */ }
    _dominoDeck = tiles;
    for (var p = 0; p < _players; p++) { dominoHands.add(_Domino(-1, p)); }
    dominoHands.clear();
    _dominoPlayerHands = List.generate(_players, (_) => <_Domino>[]);
    for (var i = 0; i < 7 * _players && tiles.isNotEmpty; i++) { _dominoPlayerHands[i % _players].add(tiles.removeLast()); }
    _dominoDeck = tiles;
    dominoChain.add(_dominoPlayerHands[0].removeAt(0));
    turn = 0;
  }

  late List<_Domino> _dominoDeck = [];
  late List<List<_Domino>> _dominoPlayerHands = [];
  void _dominoPlay(int index, bool left) {
    if (finished || widget.vsBot && turn != 0) return;
    final hand = _dominoPlayerHands[turn];
    if (index < 0 || index >= hand.length) return;
    final tile = hand[index];
    var placeLeft = left;
    if (dominoChain.isNotEmpty && !placeLeft && tile.a != dominoChain.last.b && tile.b != dominoChain.last.b && (tile.a == dominoChain.first.a || tile.b == dominoChain.first.a)) placeLeft = true;
    final edge = dominoChain.isEmpty ? tile.a : placeLeft ? dominoChain.first.a : dominoChain.last.b;
    if (dominoChain.isNotEmpty && tile.a != edge && tile.b != edge) { _say('Angka domino tidak cocok dengan ujung rantai.'); return; }
    setState(() {
      hand.removeAt(index);
      if (dominoChain.isEmpty) dominoChain.add(tile);
      else if (placeLeft) dominoChain.insert(0, tile.a == edge ? tile : tile.flip());
      else dominoChain.add(tile.a == edge ? tile.flip() : tile);
      if (hand.isEmpty) { finished = true; message = 'PEMAIN ${turn + 1} MENANG!'; return; }
      turn = (turn + 1) % _players; message = 'Giliran ${_playerName}.';
    });
    _runDominoBots();
  }

  void _dominoDraw() {
    if (finished || widget.vsBot && turn != 0) return;
    setState(() {
      if (_dominoDeck.isNotEmpty) { _dominoPlayerHands[turn].add(_dominoDeck.removeLast()); message = 'Mengambil satu domino.'; }
      else { turn = (turn + 1) % _players; message = 'Tidak ada domino yang cocok. Giliran berikutnya.'; }
    });
    _runDominoBots();
  }

  void _runDominoBots() {
    if (!widget.vsBot || finished || turn == 0) return;
    Future.delayed(const Duration(milliseconds: 550), () {
      if (!mounted || finished) return;
      final hand = _dominoPlayerHands[turn];
      final left = dominoChain.first.a, right = dominoChain.last.b;
      final i = hand.indexWhere((t) => t.a == left || t.b == left || t.a == right || t.b == right);
      if (i >= 0) {
        final t = hand[i]; final useLeft = t.a == left || t.b == left;
        setState(() { hand.removeAt(i); if (useLeft) dominoChain.insert(0, t.a == left ? t : t.flip()); else dominoChain.add(t.a == right ? t.flip() : t); if (hand.isEmpty) { finished = true; message = 'BOT $turn MENANG!'; } else { turn = (turn + 1) % _players; message = 'BOT memainkan domino.'; } });
      } else if (_dominoDeck.isNotEmpty) {
        setState(() { hand.add(_dominoDeck.removeLast()); turn = (turn + 1) % _players; message = 'BOT mengambil domino.'; });
      } else {
        setState(() { turn = (turn + 1) % _players; message = 'BOT lewat giliran.'; });
      }
      _runDominoBots();
    });
  }

  void _setupRemi() {
    remiDeck.clear(); remiDiscard.clear(); remiHands.clear(); selected.clear();
    const suits = ['♠', '♥', '♦', '♣'];
    for (var deck = 0; deck < 2; deck++) { for (final suit in suits) { for (var rank = 1; rank <= 13; rank++) { remiDeck.add(_Card(rank, suit)); } } }
    remiDeck.shuffle(_random);
    for (var p = 0; p < _players; p++) { remiHands.add(List.generate(13, (_) => remiDeck.removeLast())); }
    remiDiscard.add(remiDeck.removeLast());
    turn = 0;
  }

  void _remiDraw() {
    if (finished || turn != 0 && widget.vsBot || remiDeck.isEmpty) return;
    setState(() { remiHands[turn].add(remiDeck.removeLast()); message = 'Pilih kartu yang akan dibuang.'; });
  }

  bool _validMeld(List<_Card> cards) {
    if (cards.length < 3) return false;
    final sameRank = cards.every((c) => c.rank == cards.first.rank) && cards.map((c) => c.suit).toSet().length == cards.length;
    final sameSuit = cards.every((c) => c.suit == cards.first.suit);
    final ranks = cards.map((c) => c.rank).toList()..sort();
    final sequence = sameSuit && ranks.toSet().length == ranks.length && List.generate(ranks.length - 1, (i) => ranks[i + 1] - ranks[i]).every((v) => v == 1);
    return sameRank || sequence;
  }

  bool _isWinningRemiHand(List<_Card> cards) {
    if (cards.length != 13) return false;
    final groups = <int>[];
    for (var i = 0; i < cards.length; i++) {
      for (var j = i + 1; j < cards.length; j++) {
        for (var k = j + 1; k < cards.length; k++) {
          final three = [cards[i], cards[j], cards[k]];
          if (_validMeld(three)) groups.add((1 << i) | (1 << j) | (1 << k));
          for (var l = k + 1; l < cards.length; l++) {
            if (_validMeld([...three, cards[l]])) groups.add((1 << i) | (1 << j) | (1 << k) | (1 << l));
          }
        }
      }
    }
    final full = (1 << cards.length) - 1;
    bool cover(int mask) {
      if (mask == full) return true;
      var first = 0;
      while ((mask & (1 << first)) != 0) { first++; }
      for (final group in groups) {
        if ((group & (1 << first)) != 0 && (group & mask) == 0 && cover(mask | group)) return true;
      }
      return false;
    }
    return cover(0);
  }

  void _remiDiscard(int index) {
    if (finished || turn != 0 && widget.vsBot) return;
    setState(() {
      final card = remiHands[turn].removeAt(index); remiDiscard.add(card);
      if (remiHands[turn].isEmpty || _isWinningRemiHand(remiHands[turn])) { finished = true; message = 'PEMAIN ${turn + 1} MENANG! Kombinasi kartu lengkap.'; }
      else { turn = (turn + 1) % _players; message = 'Giliran ${_playerName} mengambil kartu.'; }
    });
    _runRemiBots();
  }

  void _runRemiBots() {
    if (!widget.vsBot || finished || turn == 0) return;
    Future.delayed(const Duration(milliseconds: 650), () {
      if (!mounted || finished) return;
      setState(() {
        if (remiDeck.isNotEmpty) remiHands[turn].add(remiDeck.removeLast());
        if (remiHands[turn].isNotEmpty) remiDiscard.add(remiHands[turn].removeAt(_random.nextInt(remiHands[turn].length)));
        if (remiHands[turn].isEmpty) { finished = true; message = 'BOT $turn MENANG!'; }
        else { turn = (turn + 1) % _players; message = 'BOT mengambil dan membuang kartu.'; }
      });
      _runRemiBots();
    });
  }

  void _say(String text) { setState(() => message = text); }

  void _carromHit() {
    if (carromTarget == null || finished || widget.vsBot && carromTurn != 0) return;
    setState(() {
      carromCoins = max(0, carromCoins - 1); score++;
      carromTarget = null;
      if (carromCoins == 0) { finished = true; message = 'SEMUA KOIN MASUK! KAMU MENANG.'; }
      else { carromTurn = (carromTurn + 1) % _players; turn = carromTurn; message = 'Koin berhasil dipukul. Giliran ${widget.vsBot ? 'BOT' : 'pemain berikutnya'}.'; }
    });
    if (widget.vsBot && !finished && carromTurn != 0) {
      Future.delayed(const Duration(milliseconds: 700), () { if (!mounted || finished) return; setState(() { carromCoins = max(0, carromCoins - 1); if (carromCoins == 0) { finished = true; message = 'BOT menyelesaikan papan.'; } else { carromTurn = 0; turn = 0; message = 'Giliran kamu.'; } }); });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFFFF8E9),
      appBar: AppBar(backgroundColor: const Color(0xFFFFF8E9), foregroundColor: _ink, elevation: 0, title: Text(widget.game.toUpperCase(), style: const TextStyle(fontWeight: FontWeight.w900, letterSpacing: 1.2, fontSize: 15)), actions: [IconButton(onPressed: _restart, icon: const Icon(Icons.refresh_rounded))]),
      body: SafeArea(child: Column(children: [
        Padding(padding: const EdgeInsets.fromLTRB(16, 4, 16, 12), child: Row(children: [
          Expanded(child: Text(widget.vsBot ? 'KAMU vs BOT' : 'MODE LOKAL · $_players PEMAIN', style: const TextStyle(color: _ink, fontWeight: FontWeight.w900, fontSize: 11, letterSpacing: .7))),
          Text('GILIRAN: ${widget.vsBot && turn > 0 ? 'BOT $turn' : widget.vsBot ? 'KAMU' : 'PEMAIN ${turn + 1}'}', style: const TextStyle(color: Color(0xFF9B7626), fontWeight: FontWeight.w900, fontSize: 10)),
        ])),
        Expanded(child: _buildBoard()),
        Container(width: double.infinity, padding: const EdgeInsets.fromLTRB(16, 12, 16, 18), decoration: const BoxDecoration(color: Colors.white, boxShadow: [BoxShadow(color: Color(0x16000000), blurRadius: 12, offset: Offset(0, -3))]), child: Column(mainAxisSize: MainAxisSize.min, children: [
          Text(finished ? message : message, textAlign: TextAlign.center, style: const TextStyle(color: _ink, fontWeight: FontWeight.w800, fontSize: 12)),
          const SizedBox(height: 10),
          if (!finished) _buildActions(),
          if (finished) FilledButton(onPressed: _restart, child: const Text('MAIN LAGI')),
        ])),
      ])),
    );
  }

  Widget _buildBoard() {
    switch (widget.game) {
      case 'UNO': return _unoBoard();
      case 'Gapleh': return _dominoBoard();
      case 'Remi Bebas': return _remiBoard();
      case 'Karambol': return _carromBoard();
      default: return const Center(child: Text('Permainan tidak ditemukan'));
    }
  }

  Widget _unoBoard() => Padding(padding: const EdgeInsets.all(14), child: Column(children: [
    Wrap(spacing: 8, runSpacing: 8, alignment: WrapAlignment.center, children: List.generate(_players, (i) => _playerChip(i, hands[i].length.toString()))),
    const Spacer(),
    const Text('KARTU TERAKHIR', style: TextStyle(color: _ink, fontWeight: FontWeight.w900, fontSize: 10, letterSpacing: 1.4)),
    const SizedBox(height: 12),
    _UnoCard(card: unoDiscard.last, large: true),
    const Spacer(),
    Text('KARTU ${widget.vsBot ? 'KAMU' : 'PEMAIN ${turn + 1}'} · ${hands[_visiblePlayer].length}', style: const TextStyle(color: _ink, fontWeight: FontWeight.w900, fontSize: 11)),
    const SizedBox(height: 10),
    Wrap(spacing: 7, runSpacing: 9, alignment: WrapAlignment.center, children: List.generate(hands[_visiblePlayer].length, (i) => GestureDetector(onTap: () => _unoPlay(i), child: _UnoCard(card: hands[_visiblePlayer][i])))),
  ]));

  Widget _dominoBoard() => Padding(padding: const EdgeInsets.all(14), child: Column(children: [
    Wrap(spacing: 7, children: List.generate(_players, (i) => _playerChip(i, _dominoPlayerHands[i].length.toString()))),
    const SizedBox(height: 22),
    const Text('RANTAI DOMINO', style: TextStyle(color: _ink, fontWeight: FontWeight.w900, fontSize: 10, letterSpacing: 1.4)),
    const SizedBox(height: 14),
    Expanded(child: SingleChildScrollView(child: Center(child: Wrap(spacing: 5, runSpacing: 7, alignment: WrapAlignment.center, children: dominoChain.map((d) => _DominoView(tile: d)).toList())))),
    const Text('DOMINO DI TANGANMU · ketuk untuk memasang di kanan', style: TextStyle(color: _ink, fontSize: 10, fontWeight: FontWeight.w800)),
    const SizedBox(height: 10),
    Wrap(spacing: 6, runSpacing: 7, alignment: WrapAlignment.center, children: List.generate(_dominoPlayerHands[_visiblePlayer].length, (i) => GestureDetector(onTap: () => _dominoPlay(i, false), child: _DominoView(tile: _dominoPlayerHands[_visiblePlayer][i])))),
  ]));

  Widget _remiBoard() => Padding(padding: const EdgeInsets.all(12), child: Column(children: [
    Wrap(spacing: 7, children: List.generate(_players, (i) => _playerChip(i, remiHands[i].length.toString()))),
    const Spacer(),
    const Text('KARTU BUANGAN TERATAS', style: TextStyle(color: _ink, fontSize: 10, fontWeight: FontWeight.w900)),
    const SizedBox(height: 10),
    if (remiDiscard.isNotEmpty) _PlayingCard(card: remiDiscard.last),
    const Spacer(),
    Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
      Text('KARTU KAMU · ${remiHands[_visiblePlayer].length}', style: const TextStyle(color: _ink, fontSize: 10, fontWeight: FontWeight.w900)),
      Text('DECK ${remiDeck.length}', style: const TextStyle(color: _ink, fontSize: 10, fontWeight: FontWeight.w800)),
    ]),
    const SizedBox(height: 9),
    Expanded(
      child: SingleChildScrollView(
        child: Wrap(
          spacing: 5,
          runSpacing: 7,
          alignment: WrapAlignment.center,
          children: List.generate(
            remiHands[_visiblePlayer].length,
            (i) => GestureDetector(
              onTap: () => _remiDiscard(i),
              child: _PlayingCard(
                card: remiHands[_visiblePlayer][i],
                small: true,
              ),
            ),
          ),
        ),
      ),
    ),
  ]));

  Widget _carromBoard() => Padding(padding: const EdgeInsets.all(16), child: Column(children: [
    Wrap(spacing: 7, children: List.generate(_players, (i) => _playerChip(i, i == 0 ? score.toString() : '0'))),
    const SizedBox(height: 14),
    Expanded(
      child: AspectRatio(
        aspectRatio: 1,
        child: Container(
          decoration: BoxDecoration(
            color: const Color(0xFFD6A66B),
            borderRadius: BorderRadius.circular(20),
            border: Border.all(color: const Color(0xFF8C5B2D), width: 8),
            boxShadow: const [
              BoxShadow(
                color: Color(0x22000000),
                blurRadius: 12,
                offset: Offset(0, 5),
              ),
            ],
          ),
          child: Stack(
            alignment: Alignment.center,
            children: [
              Positioned.fill(
                child: Padding(
                  padding: const EdgeInsets.all(22),
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      border: Border.all(color: const Color(0xFF8C5B2D), width: 2),
                      borderRadius: BorderRadius.circular(8),
                    ),
                  ),
                ),
              ),
              Container(
                width: 100,
                height: 100,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  border: Border.all(color: const Color(0xFF8C5B2D), width: 2),
                ),
              ),
              for (var i = 0; i < carromCoins; i++)
                Positioned(
                  left: 30 + (i % 3) * 25.0,
                  top: 35 + (i ~/ 3) * 25.0,
                  child: Container(
                    width: 19,
                    height: 19,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: i.isEven ? Colors.black87 : Colors.white,
                      border: Border.all(color: const Color(0xFF8C5B2D), width: 2),
                    ),
                  ),
                ),
              const Positioned(left: 5, top: 5, child: Icon(Icons.circle, size: 23, color: Color(0xFF4A2616))),
              const Positioned(right: 5, top: 5, child: Icon(Icons.circle, size: 23, color: Color(0xFF4A2616))),
              const Positioned(left: 5, bottom: 5, child: Icon(Icons.circle, size: 23, color: Color(0xFF4A2616))),
              const Positioned(right: 5, bottom: 5, child: Icon(Icons.circle, size: 23, color: Color(0xFF4A2616))),
              Positioned(
                bottom: 18,
                child: GestureDetector(
                  onTap: () => setState(() => carromTarget = carromTarget == null ? 0 : null),
                  child: Container(
                    width: 38,
                    height: 38,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: carromTarget == null ? const Color(0xFFDA3E37) : _gold,
                      border: Border.all(color: Colors.white, width: 3),
                    ),
                    child: const Icon(Icons.touch_app, color: Colors.white, size: 18),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    ),
    const SizedBox(height: 12),
    Text('KOIN TERSISA: $carromCoins · Ketuk striker untuk membidik.', style: const TextStyle(color: _ink, fontWeight: FontWeight.w800, fontSize: 10)),
  ]));

  Widget _buildActions() {
    if (widget.game == 'UNO') return SizedBox(width: double.infinity, child: FilledButton(onPressed: _unoDraw, child: const Text('AMBIL KARTU')));
    if (widget.game == 'Gapleh') return Row(children: [Expanded(child: FilledButton(onPressed: _dominoDraw, child: const Text('AMBIL / LEWATI'))), const SizedBox(width: 8), Expanded(child: OutlinedButton(onPressed: () => setState(() => message = 'Ujung kiri ${dominoChain.first.a} · ujung kanan ${dominoChain.last.b}'), child: const Text('LIHAT UJUNG')))]);
    if (widget.game == 'Remi Bebas') return Row(children: [Expanded(child: FilledButton(onPressed: _remiDraw, child: const Text('AMBIL KARTU'))), const SizedBox(width: 8), Expanded(child: OutlinedButton(onPressed: () => _say('Pilih kartu di tangan untuk membuangnya.'), child: const Text('BUANG KARTU')))]);
    return SizedBox(width: double.infinity, child: FilledButton(onPressed: _carromHit, child: const Text('PUKUL STRIKER')));
  }

  Widget _playerChip(int index, String count) => Container(padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8), decoration: BoxDecoration(color: index == turn ? const Color(0xFFFFE7A8) : Colors.white, borderRadius: BorderRadius.circular(12), border: Border.all(color: index == turn ? _gold : const Color(0xFFE8E0D1))), child: Text('${widget.vsBot && index > 0 ? 'BOT $index' : 'P${index + 1}'} · $count', style: const TextStyle(color: _ink, fontWeight: FontWeight.w900, fontSize: 9)));

  void _restart() {
    setState(() { turn = 0; score = 0; finished = false; message = 'Permainan baru dimulai'; selected.clear(); _setup(); });
  }
}

class _UnoCard extends StatelessWidget {
  final String card;
  final bool large;

  const _UnoCard({required this.card, this.large = false});

  @override
  Widget build(BuildContext context) {
    final parts = card.split(':');
    final color = switch (parts.first) {
      'R' => const Color(0xFFE64B45),
      'G' => const Color(0xFF2DAD72),
      'B' => const Color(0xFF3987D8),
      'Y' => const Color(0xFFE8BD36),
      _ => const Color(0xFF35333A),
    };

    return Container(
      width: large ? 88 : 48,
      height: large ? 132 : 76,
      decoration: BoxDecoration(
        color: color,
        borderRadius: BorderRadius.circular(9),
        border: Border.all(color: Colors.white, width: 2),
        boxShadow: const [
          BoxShadow(
            color: Color(0x22000000),
            blurRadius: 4,
            offset: Offset(0, 3),
          ),
        ],
      ),
      child: Center(
        child: Transform.rotate(
          angle: -.12,
          child: Container(
            width: large ? 65 : 37,
            height: large ? 100 : 56,
            decoration: BoxDecoration(
              color: Colors.white.withOpacity(.2),
              borderRadius: BorderRadius.circular(50),
            ),
            child: Center(
              child: Text(
                parts.last,
                textAlign: TextAlign.center,
                style: TextStyle(
                  color: Colors.white,
                  fontSize: large ? 23 : 12,
                  fontWeight: FontWeight.w900,
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _Domino {
  final int a, b;
  const _Domino(this.a, this.b);
  _Domino flip() => _Domino(b, a);
}
class _DominoView extends StatelessWidget {
  final _Domino tile;
  const _DominoView({required this.tile});
  @override
  Widget build(BuildContext context) => Container(width: 37, height: 68, decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(6), border: Border.all(color: const Color(0xFFB7A98D)), boxShadow: const [BoxShadow(color: Color(0x18000000), blurRadius: 3, offset: Offset(0, 2))]), child: Column(children: [Expanded(child: Center(child: Text('${tile.a}', style: const TextStyle(color: _ink, fontWeight: FontWeight.w900, fontSize: 19)))), Container(height: 1, color: const Color(0xFFB7A98D)), Expanded(child: Center(child: Text('${tile.b}', style: const TextStyle(color: _ink, fontWeight: FontWeight.w900, fontSize: 19))))]));
}

class _Card {
  final int rank; final String suit;
  const _Card(this.rank, this.suit);
  String get label => rank == 1 ? 'A' : rank == 11 ? 'J' : rank == 12 ? 'Q' : rank == 13 ? 'K' : '$rank';
  bool get red => suit == '♥' || suit == '♦';
}
class _PlayingCard extends StatelessWidget {
  final _Card card; final bool small;
  const _PlayingCard({required this.card, this.small = false});
  @override
  Widget build(BuildContext context) => Container(width: small ? 43 : 70, height: small ? 66 : 104, decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(7), border: Border.all(color: const Color(0xFFD8D0C1)), boxShadow: const [BoxShadow(color: Color(0x18000000), blurRadius: 3, offset: Offset(0, 2))]), child: Center(child: Text('${card.label}${card.suit}', style: TextStyle(color: card.red ? const Color(0xFFD63F43) : _ink, fontWeight: FontWeight.w900, fontSize: small ? 15 : 24))));
}
