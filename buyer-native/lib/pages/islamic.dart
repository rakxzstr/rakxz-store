import 'dart:convert';

import 'package:audioplayers/audioplayers.dart';
import 'package:flutter/material.dart';

import '../api.dart';
import '../ui.dart';

/// Ambil JSON dari layanan luar. Token akun sengaja tidak ikut dikirim.
Future<dynamic> fetchData(String url) async {
  try {
    final response = await Api.client.get(Uri.parse(url)).timeout(const Duration(seconds: 25));
    if (response.statusCode != 200) throw ApiException('Server data memberi respons ${response.statusCode}.');
    final json = jsonDecode(utf8.decode(response.bodyBytes));
    if (json is Map) {
      if (json['status'] == false) throw ApiException('${json['message'] ?? 'Data tidak tersedia.'}');
      return json['data'] ?? json['result'] ?? json;
    }
    return json;
  } on ApiException {
    rethrow;
  } catch (_) {
    throw ApiException('Gagal memuat data. Periksa internet lalu coba lagi.');
  }
}

/// Memuat data sekali, dengan tombol coba lagi.
class Loader<T> extends StatefulWidget {
  const Loader({super.key, required this.load, required this.builder});
  final Future<T> Function() load;
  final Widget Function(BuildContext, T) builder;
  @override
  State<Loader<T>> createState() => _LoaderState<T>();
}

class _LoaderState<T> extends State<Loader<T>> {
  late Future<T> _future = widget.load();

  @override
  Widget build(BuildContext context) => FutureBuilder<T>(
        future: _future,
        builder: (context, snapshot) {
          if (snapshot.connectionState != ConnectionState.done) {
            return const Center(child: CircularProgressIndicator());
          }
          if (snapshot.hasError) {
            return PageList(children: [
              Note('${snapshot.error}', color: red),
              OutlinedButton(
                onPressed: () => setState(() {
                  _future = widget.load();
                }),
                child: const Text('Coba lagi'),
              ),
            ]);
          }
          return widget.builder(context, snapshot.data as T);
        },
      );
}

class IslamicPage extends StatelessWidget {
  const IslamicPage({super.key});
  @override
  Widget build(BuildContext context) => const DefaultTabController(
        length: 3,
        child: Scaffold(
          appBar: _IslamicBar(),
          body: SafeArea(child: TabBarView(children: [QuranTab(), PrayerTab(), DoaTab()])),
        ),
      );
}

class _IslamicBar extends StatelessWidget implements PreferredSizeWidget {
  const _IslamicBar();
  @override
  Size get preferredSize => const Size.fromHeight(kToolbarHeight + kTextTabBarHeight);
  @override
  Widget build(BuildContext context) => AppBar(
        title: const Text('Tools Islami'),
        bottom: const TabBar(tabs: [Tab(text: 'Al-Qur\'an'), Tab(text: 'Shalat'), Tab(text: 'Doa')]),
      );
}

class QuranTab extends StatefulWidget {
  const QuranTab({super.key});
  @override
  State<QuranTab> createState() => _QuranTabState();
}

class _QuranTabState extends State<QuranTab> {
  String _term = '';

  @override
  Widget build(BuildContext context) => Loader<List<Map<String, dynamic>>>(
        load: () async => asList(await fetchData('https://equran.id/api/v2/surat')),
        builder: (context, surahs) {
          final found = surahs
              .where((s) => '${s['nomor']} ${s['namaLatin']} ${s['arti']}'.toLowerCase().contains(_term))
              .toList();
          return Column(children: [
            Padding(
              padding: const EdgeInsets.all(16),
              child: TextField(
                onChanged: (value) => setState(() => _term = value.trim().toLowerCase()),
                decoration: const InputDecoration(labelText: 'Cari surat', prefixIcon: Icon(Icons.search)),
              ),
            ),
            Expanded(
              child: ListView.builder(
                itemCount: found.length,
                itemBuilder: (_, index) {
                  final s = found[index];
                  return ListTile(
                    leading: CircleAvatar(backgroundColor: yellow, foregroundColor: ink, child: Text('${s['nomor']}')),
                    title: Text('${s['namaLatin']}', style: const TextStyle(fontWeight: FontWeight.w700)),
                    subtitle: Text('${s['arti']} · ${s['jumlahAyat']} ayat'),
                    trailing: Text('${s['nama']}', style: const TextStyle(fontSize: 20)),
                    onTap: () => Navigator.push(context,
                        MaterialPageRoute<void>(builder: (_) => SurahPage(asInt(s['nomor']), '${s['namaLatin']}'))),
                  );
                },
              ),
            ),
          ]);
        },
      );
}

class SurahPage extends StatefulWidget {
  const SurahPage(this.number, this.name, {super.key});
  final int number;
  final String name;
  @override
  State<SurahPage> createState() => _SurahPageState();
}

class _SurahPageState extends State<SurahPage> {
  // Dibuat saat pertama dipakai.
  AudioPlayer? _player;
  String _playing = '';

  @override
  void dispose() {
    _player?.dispose();
    super.dispose();
  }

  Future<void> _play(String url) async {
    try {
      final player = _player ??= AudioPlayer()
        ..onPlayerComplete.listen((_) {
          if (mounted) setState(() => _playing = '');
        });
      if (_playing == url) {
        await player.stop();
        if (mounted) setState(() => _playing = '');
        return;
      }
      await player.stop();
      if (mounted) setState(() => _playing = url);
      await player.play(UrlSource(url));
    } catch (_) {
      if (!mounted) return;
      setState(() => _playing = '');
      toast(context, 'Audio belum dapat diputar.');
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: Text(widget.name)),
        body: SafeArea(
          child: Loader<List<Map<String, dynamic>>>(
            load: () async {
              final data = await fetchData('https://equran.id/api/v2/surat/${widget.number}');
              return asList((data as Map)['ayat']);
            },
            builder: (context, verses) => ListView.builder(
              padding: const EdgeInsets.fromLTRB(16, 16, 20, 24),
              itemCount: verses.length,
              itemBuilder: (_, index) {
                final a = verses[index];
                final audio = a['audio'] is Map ? a['audio'] as Map : const {};
                final url = '${audio['05'] ?? audio['01'] ?? ''}';
                return Box(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                    Row(children: [
                      CircleAvatar(
                          radius: 16, backgroundColor: yellow, foregroundColor: ink, child: Text('${a['nomorAyat']}')),
                      const Spacer(),
                      if (url.isNotEmpty)
                        IconButton(
                          tooltip: 'Dengarkan',
                          icon: Icon(_playing == url ? Icons.stop_circle : Icons.play_circle, size: 30, color: blue),
                          onPressed: () => _play(url),
                        ),
                    ]),
                    const SizedBox(height: 8),
                    Text('${a['teksArab'] ?? ''}',
                        textAlign: TextAlign.right,
                        textDirection: TextDirection.rtl,
                        style: const TextStyle(fontSize: 28, height: 2, color: ink)),
                    Note('${a['teksLatin'] ?? ''}', color: blue),
                    Note('${a['teksIndonesia'] ?? ''}'),
                  ]),
                );
              },
            ),
          ),
        ),
      );
}

class PrayerTab extends StatefulWidget {
  const PrayerTab({super.key});
  @override
  State<PrayerTab> createState() => _PrayerTabState();
}

class _PrayerTabState extends State<PrayerTab> {
  final _city = TextEditingController(text: 'Jakarta');
  String _zone = 'Asia/Jakarta';
  Map<String, dynamic>? _day;
  String _title = '';
  String _error = '';
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _city.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    final query = _city.text.trim();
    if (query.isEmpty) return;
    setState(() {
      _busy = true;
      _error = '';
      _day = null;
    });
    try {
      final found =
          asList(await fetchData('https://api.myquran.com/v3/sholat/kabkota/cari/${Uri.encodeComponent(query)}'));
      if (found.isEmpty) throw ApiException('Kota/kabupaten tidak ditemukan.');
      final wanted = query.toUpperCase();
      final city = found.firstWhere(
        (c) => '${c['lokasi']}'.toUpperCase() == 'KOTA $wanted',
        orElse: () => found.first,
      );
      final data = await fetchData(
          'https://api.myquran.com/v3/sholat/jadwal/${Uri.encodeComponent('${city['id']}')}/today?tz=${Uri.encodeComponent(_zone)}');
      final schedule = (data as Map)['jadwal'] as Map<String, dynamic>;
      final key = schedule.keys.firstWhere((k) => RegExp(r'^\d{4}-\d{2}-\d{2}$').hasMatch(k), orElse: () => '');
      _day = key.isEmpty ? schedule : schedule[key] as Map<String, dynamic>;
      _title = '${city['lokasi']} ${key.isEmpty ? '' : '· $key'}';
    } on ApiException catch (error) {
      _error = error.message;
    } catch (_) {
      _error = 'Jadwal belum tersedia.';
    }
    if (mounted) setState(() => _busy = false);
  }

  @override
  Widget build(BuildContext context) {
    const names = {
      'imsak': 'Imsak',
      'subuh': 'Subuh',
      'dzuhur': 'Dzuhur',
      'ashar': 'Ashar',
      'maghrib': 'Maghrib',
      'isya': 'Isya'
    };
    return PageList(children: [
      TextField(
        controller: _city,
        onSubmitted: (_) => _load(),
        decoration: const InputDecoration(labelText: 'Kota atau kabupaten'),
      ),
      const SizedBox(height: 12),
      DropdownButtonFormField<String>(
        initialValue: _zone,
        decoration: const InputDecoration(labelText: 'Zona waktu'),
        items: const [
          DropdownMenuItem(value: 'Asia/Jakarta', child: Text('WIB')),
          DropdownMenuItem(value: 'Asia/Makassar', child: Text('WITA')),
          DropdownMenuItem(value: 'Asia/Jayapura', child: Text('WIT')),
        ],
        onChanged: (value) => _zone = value ?? _zone,
      ),
      const SizedBox(height: 12),
      FilledButton(onPressed: _busy ? null : _load, child: Text(_busy ? 'Memuat...' : 'Tampilkan jadwal')),
      Note(_error, color: red),
      const SizedBox(height: 12),
      if (_day != null) ...[
        Title2(_title),
        for (final entry in names.entries)
          if (_day![entry.key] != null)
            Box(
              child: Row(children: [
                Expanded(child: Text(entry.value, style: const TextStyle(fontWeight: FontWeight.w700))),
                Text('${_day![entry.key]}', style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w900)),
              ]),
            ),
      ],
    ]);
  }
}

/// Bentuk data doa tidak tetap, jadi dicari objek yang punya teks Arab.
List<Map<String, String>> findDoa(dynamic value, [List<Map<String, String>>? out, int depth = 0]) {
  final list = out ?? <Map<String, String>>[];
  if (depth > 8 || value == null) return list;
  if (value is List) {
    for (final item in value) {
      findDoa(item, list, depth + 1);
    }
    return list;
  }
  if (value is! Map) return list;
  final fields = {for (final e in value.entries) '${e.key}'.toLowerCase().replaceAll(RegExp('[^a-z0-9]'), ''): e.value};
  String pick(List<String> keys) {
    for (final key in keys) {
      final v = fields[key];
      if (v is String && v.trim().isNotEmpty) return v.trim();
    }
    return '';
  }

  final arab = pick(['arab', 'arabic', 'arabtext', 'teksarab', 'doaarab', 'ayat', 'teks', 'text']);
  final latin = pick(['latin', 'tekslatin', 'transliterasi', 'transliteration', 'bacaan']);
  final meaning = pick(['artinya', 'arti', 'terjemahan', 'translation', 'indonesia', 'teksindonesia', 'meaning']);
  if (arab.isNotEmpty && (latin.isNotEmpty || meaning.isNotEmpty)) {
    final title = pick(['judul', 'nama', 'name', 'title', 'namadoa', 'doa']);
    list.add({'title': title.isEmpty ? 'Doa ${list.length + 1}' : title, 'arab': arab, 'latin': latin, 'meaning': meaning});
  } else {
    for (final item in value.values) {
      findDoa(item, list, depth + 1);
    }
  }
  return list;
}

class DoaTab extends StatelessWidget {
  const DoaTab({super.key});
  @override
  Widget build(BuildContext context) => Loader<List<Map<String, String>>>(
        load: () async {
          final doa = findDoa(await fetchData('https://api.nexadev.my.id/api/doa'));
          if (doa.isEmpty) throw ApiException('Data doa belum tersedia.');
          return doa;
        },
        builder: (context, doa) => ListView.builder(
          padding: const EdgeInsets.fromLTRB(16, 16, 20, 24),
          itemCount: doa.length,
          itemBuilder: (_, i) => Box(
            child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              Title2(doa[i]['title']!),
              Text(doa[i]['arab']!,
                  textAlign: TextAlign.right,
                  textDirection: TextDirection.rtl,
                  style: const TextStyle(fontSize: 24, height: 1.9)),
              Note(doa[i]['latin']!, color: blue),
              Note(doa[i]['meaning']!),
            ]),
          ),
        ),
      );
}
