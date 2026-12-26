import 'dart:convert';
import 'dart:typed_data';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;

import '../api.dart';
import '../ui.dart';

// Alamat yang sama dengan halaman /tools di website.
const toolApi = 'https://api.nexadev.my.id';
const uploaderUrl = 'https://clooud.my.id/uploder/';

enum Input { text, number, link, image, video }

class Field {
  const Field(this.key, this.label, [this.type = Input.text, this.initial = '']);
  final String key;
  final String label;
  final Input type;
  final String initial;
}

class Tool {
  const Tool(this.category, this.name, this.path, this.fields);
  final String category;
  final String name;

  /// Kosong = hanya mengunggah file.
  final String path;
  final List<Field> fields;
}

const _nick = [Field('nickname1', 'Nickname 1'), Field('nickname2', 'Nickname 2')];
const _lobby = [..._nick, Field('nickname3', 'Nickname 3'), Field('nickname4', 'Nickname 4')];
Field _link(String label) => Field('url', label, Input.link);

final tools = <Tool>[
  const Tool('Generator', 'Fake FF Duo', '/fakeffduo', _nick),
  const Tool('Generator', 'Fake FF Solo', '/fakeff', [Field('usn', 'Username')]),
  const Tool('Generator', 'Fake FF Lobby 4', '/api/fakeff4/', _lobby),
  const Tool('Generator', 'Fake FF Lobby 5', '/api/fakeff5/', [..._lobby, Field('nickname5', 'Nickname 5')]),
  const Tool('Generator', 'Music Card', '/api/musiccard/', [Field('lagu', 'Judul lagu'), Field('artis', 'Artis')]),
  const Tool('Generator', 'WMP 1', '/wmp1', [Field('text', 'Teks (pisah dengan |)')]),
  const Tool('Generator', 'WMP 2', '/wmp2', [Field('text', 'Teks (pisah dengan |)')]),
  const Tool('Generator', 'To QR', '/tools/toqr', [Field('url', 'Teks atau link', Input.link)]),
  Tool('Downloader', 'TikTok', '/api/snaptik/', [_link('Link TikTok')]),
  Tool('Downloader', 'Instagram', '/api/sanapsave', [_link('Link Instagram')]),
  Tool('Downloader', 'CapCut', '/api/capcut', [_link('Link CapCut')]),
  Tool('Downloader', 'Spotify', '/api/spotify', [_link('Link Spotify')]),
  Tool('Downloader', 'Apple Music', '/api/applemusic', [_link('Link Apple Music')]),
  Tool('Downloader', 'SoundCloud', '/api/soundcloud/', [_link('Link SoundCloud')]),
  Tool('Downloader', 'MediaFire', '/api/mediafire', [_link('Link MediaFire')]),
  Tool('Downloader', 'Pinterest', '/api/pin', [_link('Link Pinterest')]),
  const Tool('Stalker', 'Stalker FF', '/api/ff', [Field('id', 'UID Free Fire', Input.number)]),
  const Tool('Stalker', 'Stalker Roblox', '/api/roblox', [Field('username', 'Username Roblox')]),
  const Tool('Stalker', 'Stalker Instagram', '/api/instagramstalker', [Field('username', 'Username Instagram')]),
  const Tool('AI', 'ChatGPT Pro', '/ai/chatgptpro', [Field('q', 'Pertanyaan')]),
  const Tool('Tools', 'Remove Background', '/tools/remove/', [Field('url', 'Gambar', Input.image)]),
  const Tool('Tools', 'Auto Trace', '/api/autotrace/', [Field('url', 'Gambar', Input.image)]),
  const Tool('Tools', 'PNG to JPG', '/api/pngtojpg/', [Field('url', 'Gambar PNG', Input.image)]),
  const Tool('Tools', 'Foto to ASCII', '/api/pngtoascli/', [Field('url', 'Foto', Input.image)]),
  const Tool('Tools', 'MP4 to ASCII', '/api/toascli/', [Field('url', 'Video MP4', Input.video)]),
  const Tool('Tools', 'Foto Live', '/api/fotolive/', [Field('url', 'Video MP4', Input.video)]),
  Tool('Tools', 'AM Preset', '/api/ampreset', [_link('Link TikTok preset')]),
  const Tool('Tools', 'Wink HD', '/api/wink', [Field('url', 'Gambar', Input.image)]),
  const Tool('Tools', 'Uploader', '', [Field('url', 'File gambar atau video', Input.video)]),
];

/// Ambil semua tautan dan data teks dari hasil JSON yang bentuknya berbeda-beda.
void readResult(dynamic value, List<(String, String)> links, List<(String, String)> info,
    [String key = 'Hasil', int depth = 0]) {
  if (depth > 6 || value == null || links.length + info.length > 80) return;
  if (value is Map) {
    for (final e in value.entries) {
      if (const ['status', 'success', 'ok', 'code', 'creator', 'author_api'].contains('${e.key}')) continue;
      readResult(e.value, links, info, '${e.key}', depth + 1);
    }
  } else if (value is List) {
    for (var i = 0; i < value.length; i++) {
      readResult(value[i], links, info, value.length > 1 ? '$key ${i + 1}' : key, depth + 1);
    }
  } else {
    final text = '$value'.trim();
    if (text.isEmpty) return;
    if (text.startsWith('http://') || text.startsWith('https://')) {
      if (!links.any((l) => l.$2 == text)) links.add((key, text));
    } else {
      info.add((key, text));
    }
  }
}

Future<String> uploadFile(String path) async {
  final request = http.MultipartRequest('POST', Uri.parse(uploaderUrl))
    ..files.add(await http.MultipartFile.fromPath('files[]', path));
  final response = await http.Response.fromStream(await Api.client.send(request).timeout(const Duration(minutes: 2)));
  final data = jsonDecode(response.body);
  final files = data is Map ? data['files'] : null;
  if (files is List && files.isNotEmpty && files.first['url'] != null) return '${files.first['url']}';
  throw ApiException('Upload gagal.');
}

class ToolsPage extends StatefulWidget {
  const ToolsPage({super.key});
  @override
  State<ToolsPage> createState() => _ToolsPageState();
}

class _ToolsPageState extends State<ToolsPage> {
  String _term = '';

  @override
  Widget build(BuildContext context) {
    final found = tools.where((t) => '${t.name} ${t.category}'.toLowerCase().contains(_term)).toList();
    return Scaffold(
      appBar: AppBar(title: const Text('Tools')),
      body: SafeArea(
        child: PageList(children: [
          TextField(
            onChanged: (value) => setState(() => _term = value.trim().toLowerCase()),
            decoration: const InputDecoration(labelText: 'Cari tool', prefixIcon: Icon(Icons.search)),
          ),
          const SizedBox(height: 16),
          for (final category in {for (final t in found) t.category}) ...[
            Title2(category),
            for (final tool in found.where((t) => t.category == category))
              Box(
                onTap: () => Navigator.push(context, MaterialPageRoute<void>(builder: (_) => ToolPage(tool))),
                child: Text('${tool.name}  →', style: const TextStyle(fontWeight: FontWeight.w700)),
              ),
          ],
        ]),
      ),
    );
  }
}

class ToolPage extends StatefulWidget {
  const ToolPage(this.tool, {super.key});
  final Tool tool;
  @override
  State<ToolPage> createState() => _ToolPageState();
}

class _ToolPageState extends State<ToolPage> {
  late final Map<String, TextEditingController> _inputs = {
    for (final f in widget.tool.fields) f.key: TextEditingController(text: f.initial)
  };
  bool _busy = false;
  String _status = '';
  String _error = '';
  Uint8List? _image;
  String _resultUrl = '';
  List<(String, String)> _links = [];
  List<(String, String)> _info = [];

  @override
  void dispose() {
    for (final c in _inputs.values) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _pick(Field field) async {
    try {
      final any = widget.tool.path.isEmpty;
      final picked = await FilePicker.platform.pickFiles(
          type: any ? FileType.media : (field.type == Input.video ? FileType.video : FileType.image));
      final path = picked?.files.single.path;
      if (path == null) return;
      if ((picked?.files.single.size ?? 0) > 100 * 1024 * 1024) throw ApiException('File melebihi 100 MB.');
      setState(() {
        _busy = true;
        _status = 'Mengunggah...';
        _error = '';
      });
      _inputs[field.key]!.text = await uploadFile(path);
    } catch (error) {
      _error = error is ApiException ? error.message : 'Upload gagal. Periksa internet Anda.';
    }
    if (mounted) setState(() => _busy = false);
  }

  Future<void> _run() async {
    final values = {for (final e in _inputs.entries) e.key: e.value.text.trim()};
    if (values.values.any((v) => v.isEmpty)) {
      setState(() => _error = 'Lengkapi semua isian dulu.');
      return;
    }
    setState(() {
      _busy = true;
      _status = 'Memproses...';
      _error = '';
      _image = null;
      _resultUrl = '';
      _links = [];
      _info = [];
    });
    try {
      if (widget.tool.path.isEmpty) {
        _links = [('File', values['url']!)];
      } else {
        final uri = Uri.parse('$toolApi${widget.tool.path}').replace(queryParameters: values);
        final response = await Api.client.get(uri).timeout(const Duration(minutes: 2));
        final type = response.headers['content-type'] ?? '';
        final ok = response.statusCode == 200;
        if (ok && type.startsWith('image/')) {
          _image = response.bodyBytes;
          _resultUrl = '$uri';
        } else if (ok && (type.startsWith('video/') || type.startsWith('audio/') || type.contains('octet-stream'))) {
          _resultUrl = '$uri';
        } else {
          dynamic data;
          try {
            data = jsonDecode(utf8.decode(response.bodyBytes));
          } catch (_) {
            throw ApiException('Format hasil tidak dikenali (${response.statusCode}).');
          }
          if (!ok || (data is Map && (data['status'] == false || data['success'] == false || data['ok'] == false))) {
            final message = data is Map ? data['message'] ?? data['error'] : null;
            throw ApiException(message is String ? message : 'Gagal diproses (${response.statusCode}).');
          }
          final links = <(String, String)>[];
          final info = <(String, String)>[];
          readResult(data, links, info);
          if (links.isEmpty && info.isEmpty) throw ApiException('Server tidak mengirim hasil.');
          _links = links;
          _info = info;
        }
      }
    } catch (error) {
      _error = error is ApiException ? error.message : 'Gagal terhubung ke server. Coba lagi.';
    }
    if (mounted) setState(() => _busy = false);
  }

  @override
  Widget build(BuildContext context) {
    final upload = widget.tool.path.isEmpty;
    return Scaffold(
      appBar: AppBar(title: Text(widget.tool.name)),
      body: SafeArea(
        child: PageList(children: [
          Box(
            child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              for (final f in widget.tool.fields) ...[
                TextField(
                  controller: _inputs[f.key],
                  keyboardType: f.type == Input.number ? TextInputType.number : null,
                  decoration: InputDecoration(labelText: f.label),
                ),
                if (f.type == Input.image || f.type == Input.video) ...[
                  const SizedBox(height: 8),
                  OutlinedButton.icon(
                    onPressed: _busy ? null : () => _pick(f),
                    icon: const Icon(Icons.upload_file),
                    label: const Text('Pilih file dari HP'),
                  ),
                ],
                const SizedBox(height: 12),
              ],
              FilledButton(
                onPressed: _busy ? null : _run,
                child: Text(_busy ? _status : (upload ? 'Tampilkan link' : 'Proses')),
              ),
              Note(_error, color: red),
            ]),
          ),
          if (_image != null)
            Box(
              child: Image.memory(_image!,
                  errorBuilder: (_, __, ___) => const Note('Gambar tidak bisa ditampilkan. Buka hasilnya.')),
            ),
          if (_resultUrl.isNotEmpty)
            FilledButton.icon(
              onPressed: () => openLink(context, _resultUrl),
              icon: const Icon(Icons.open_in_new),
              label: const Text('Buka / unduh hasil'),
            ),
          if (_info.isNotEmpty)
            Box(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                for (final (key, value) in _info) SelectableText('$key: $value'),
              ]),
            ),
          for (final (label, url) in _links)
            Box(
              child: Row(children: [
                Expanded(child: Text(label, style: const TextStyle(fontWeight: FontWeight.w700))),
                IconButton(tooltip: 'Salin link', icon: const Icon(Icons.copy), onPressed: () => copyText(context, url)),
                IconButton(
                    tooltip: 'Buka atau unduh', icon: const Icon(Icons.download), onPressed: () => openLink(context, url)),
              ]),
            ),
        ]),
      ),
    );
  }
}
