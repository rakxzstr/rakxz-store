import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'fx.dart';
import 'site.dart';

const _native = MethodChannel('rakxz/update');
const _versionUrl = 'https://github.com/rakxzstr/rakxz-store/releases/download/app-latest/app-version.json';

class _Page extends StatelessWidget {
  const _Page({required this.children});
  final List<Widget> children;
  @override
  Widget build(BuildContext context) => Scaffold(
        body: TechBackground(
          child: SafeArea(
            child: Center(
              child: SingleChildScrollView(
                padding: const EdgeInsets.all(20),
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 420),
                  child: GlassCard(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: children),
                  ),
                ),
              ),
            ),
          ),
        ),
      );
}

const _title = TextStyle(fontSize: 21, fontWeight: FontWeight.w900);

/// Menahan aplikasi sampai versi terbaru terpasang. Kalau versi tidak bisa dicek, aplikasi tetap jalan.
class UpdateGate extends StatefulWidget {
  const UpdateGate({super.key, required this.child});
  final Widget child;
  @override
  State<UpdateGate> createState() => _UpdateGateState();
}

class _UpdateGateState extends State<UpdateGate> with WidgetsBindingObserver {
  AppUpdate? update;
  bool checked = false;
  double? progress; // null = belum mengunduh
  String? apk;
  String note = '';

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    check();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed && update == null) check();
  }

  Future<void> check() async {
    final client = HttpClient()..connectionTimeout = const Duration(seconds: 6);
    AppUpdate? found;
    try {
      final current = await _native.invokeMethod<int>('build') ?? 0;
      final response = await (await client.getUrl(Uri.parse(_versionUrl))).close().timeout(const Duration(seconds: 8));
      if (response.statusCode == 200) {
        final text = await response.transform(utf8.decoder).join().timeout(const Duration(seconds: 8));
        found = AppUpdate.newer(text, current);
      }
    } catch (_) {}
    client.close(force: true);
    if (mounted) {
      setState(() {
        update = found ?? update;
        checked = true;
      });
    }
  }

  // Unduhan tetap berjalan walau pengguna pindah aplikasi sebentar.
  Future<void> download() async {
    setState(() {
      progress = 0;
      note = '';
    });
    final client = HttpClient()..connectionTimeout = const Duration(seconds: 15);
    try {
      final folder = await _native.invokeMethod<String>('folder');
      final part = File('$folder/update.part');
      final response = await (await client.getUrl(Uri.parse(update!.url))).close();
      if (response.statusCode != 200) throw const HttpException('gagal');
      final total = response.contentLength;
      final sink = part.openWrite();
      var received = 0;
      try {
        await for (final chunk in response.timeout(const Duration(seconds: 30))) {
          sink.add(chunk);
          received += chunk.length;
          if (mounted && total > 0) setState(() => progress = received / total);
        }
      } finally {
        await sink.close();
      }
      if (total > 0 && received != total) throw const HttpException('tidak lengkap');
      apk = (await part.rename('$folder/RAKXZ-STORE.apk')).path;
      await install();
    } catch (_) {
      note = 'Unduhan gagal. Periksa internet Anda lalu coba lagi.';
    }
    client.close(force: true);
    if (mounted) setState(() => progress = null);
  }

  Future<void> install() async {
    final started = await _native.invokeMethod<bool>('install', {'path': apk}) ?? false;
    if (mounted) {
      setState(() => note = started
          ? 'Ketuk Instal pada layar Android.'
          : 'Izinkan pemasangan dari RAKXZ STORE, kembali ke sini, lalu ketuk Pasang.');
    }
  }

  @override
  Widget build(BuildContext context) {
    if (!checked) return const Scaffold(body: TechBackground(child: TechLoader()));
    final info = update;
    if (info == null) return widget.child;
    return PopScope(
      canPop: false,
      child: _Page(children: [
        const Text('Pembaruan wajib', style: _title),
        const SizedBox(height: 8),
        Text('${info.title} versi ${info.version}', style: const TextStyle(fontWeight: FontWeight.w700)),
        const SizedBox(height: 6),
        Text(info.description),
        const SizedBox(height: 14),
        const Text('Yang baru', style: TextStyle(fontWeight: FontWeight.w700)),
        for (final change in info.changes) Padding(padding: const EdgeInsets.only(top: 4), child: Text('• $change')),
        const SizedBox(height: 18),
        if (progress != null) ...[
          LinearProgressIndicator(value: progress == 0 ? null : progress, minHeight: 8),
          const SizedBox(height: 8),
          Text('Mengunduh ${(progress! * 100).round()}%', textAlign: TextAlign.center),
        ] else
          FilledButton(
              onPressed: apk == null ? download : install,
              child: Text(apk == null ? 'Download pembaruan' : 'Pasang')),
        if (note.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 10), child: Text(note, textAlign: TextAlign.center)),
      ]),
    );
  }
}
