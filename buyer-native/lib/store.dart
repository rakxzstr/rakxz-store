import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:webview_flutter_android/webview_flutter_android.dart';

import 'fx.dart';
import 'gates.dart';
import 'site.dart';

const lastUrlKey = 'last_url';

/// Website RAKXZ STORE dengan tema glass. Tata letak dan fitur sama dengan website.
class StorePage extends StatefulWidget {
  const StorePage({
    super.key,
    required this.prefs,
    required this.scripts,
    required this.session,
    required this.onLogout,
  });

  final SharedPreferences prefs;
  final List<String> scripts;

  /// Sesi baru dari layar login, null kalau website sudah menyimpannya.
  final Map<String, dynamic>? session;
  final VoidCallback onLogout;

  @override
  State<StorePage> createState() => _StorePageState();
}

class _StorePageState extends State<StorePage> {
  late final WebViewController web;
  int progress = 0;
  bool covered = true;
  bool opening = true; // layar loading penuh hanya saat aplikasi baru dibuka
  bool failed = false;
  bool leaving = false;
  Timer? reveal;

  @override
  void initState() {
    super.initState();
    web = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setBackgroundColor(pageColor)
      ..setNavigationDelegate(NavigationDelegate(
        onProgress: (value) => setState(() => progress = value),
        onPageStarted: (url) {
          final uri = Uri.tryParse(url);
          setState(() {
            failed = false;
            covered = opening;
          });
          guard(uri);
          // Cadangan: setelah ini layar loading website yang terlihat.
          if (opening) uncover(const Duration(seconds: 10));
        },
        onPageFinished: (url) async {
          if (url.startsWith(bootUrl)) return;
          remember(url);
          if (isStore(Uri.tryParse(url))) {
            await web.runJavaScript('window.__rakxzDark=$isDark;');
            for (final script in widget.scripts) {
              await web.runJavaScript(script);
            }
          }
          // Halaman dengan layar loading sendiri memberi tahu lewat RakxzReady saat sudah siap.
          var waits = false;
          try {
            waits = '${await web.runJavaScriptReturningResult('!!window.__rakxzBoot && !window.__rakxzReady')}' == 'true';
          } catch (_) {}
          if (!waits) uncover(const Duration(milliseconds: 250));
        },
        onUrlChange: (change) {
          guard(Uri.tryParse(change.url ?? ''));
          remember(change.url);
        },
        onWebResourceError: (error) {
          if (error.isForMainFrame ?? false) setState(() => failed = true);
        },
        onNavigationRequest: (request) {
          final uri = Uri.tryParse(request.url);
          if (!request.isMainFrame) return NavigationDecision.navigate;
          if (isLoginPage(uri)) {
            logout();
          } else if (uri != null && opensOutside(uri)) {
            launchUrl(uri, mode: LaunchMode.externalApplication);
          } else if (isStore(uri)) {
            if (!isHidden(uri!)) return NavigationDecision.navigate;
            web.loadRequest(Uri.parse(dashboard));
          } else if (uri != null && ['https', 'whatsapp', 'tg', 'mailto', 'tel'].contains(uri.scheme)) {
            launchUrl(uri, mode: LaunchMode.externalApplication);
          }
          return NavigationDecision.prevent;
        },
      ))
      // Penanda bahwa aplikasi ini sudah punya pembaruan dari dalam aplikasi.
      ..addJavaScriptChannel('RakxzApp', onMessageReceived: (_) {})
      ..addJavaScriptChannel('RakxzBackground', onMessageReceived: (message) => background(message.message))
      ..addJavaScriptChannel('RakxzReady', onMessageReceived: (_) => uncover(const Duration(milliseconds: 150)))
      ..addJavaScriptChannel('RakxzTheme', onMessageReceived: (message) {
        final dark = message.message == 'dark';
        themeMode.value = dark ? ThemeMode.dark : ThemeMode.light;
        widget.prefs.setBool('dark', dark);
        web.setBackgroundColor(pageColor);
      })
      ..addJavaScriptChannel('RakxzDownload', onMessageReceived: (message) => download(message.message))
      ..setOnJavaScriptAlertDialog((request) async {
        await ask(request.message, confirm: false);
      })
      ..setOnJavaScriptConfirmDialog((request) async => await ask(request.message) != null)
      ..setOnJavaScriptTextInputDialog(
          (request) async => await ask(request.message, input: request.defaultText ?? '') ?? '');

    final platform = web.platform;
    if (platform is AndroidWebViewController) {
      platform.setOnShowFileSelector(pickFiles);
      // Ukuran huruf mengikuti website, bukan pengaturan huruf HP.
      platform.setTextZoom(100);
    }

    final saved = widget.prefs.getString(lastUrlKey);
    final start = saved != null && canRemember(Uri.tryParse(saved)) ? saved : dashboard;
    final session = widget.session;
    if (session == null) {
      web.loadRequest(Uri.parse(start));
    } else {
      web.loadHtmlString(bootHtml(session, dashboard), baseUrl: bootUrl);
    }
  }

  @override
  void dispose() {
    reveal?.cancel();
    super.dispose();
  }

  void uncover(Duration delay) {
    reveal?.cancel();
    reveal = Timer(delay, () {
      if (mounted) {
        setState(() {
          covered = false;
          opening = false;
        });
      }
    });
  }

  void guard(Uri? uri) {
    if (isLoginPage(uri)) {
      logout();
    } else if (isStore(uri) && uri.toString() != bootUrl && isHidden(uri!)) {
      web.loadRequest(Uri.parse(dashboard));
    }
  }

  void logout() {
    if (leaving) return;
    leaving = true;
    widget.prefs.remove(lastUrlKey);
    widget.onLogout();
  }

  Future<void> background(String message) async {
    final file = jsonDecode(message) as Map<String, dynamic>;
    final name = '${file['name']}'.replaceAll(RegExp(r'[\\/:*?"<>|]'), '_');
    var started = false;
    try {
      started = await const MethodChannel('rakxz/download')
              .invokeMethod<bool>('background', {'url': file['url'], 'name': name}) ??
          false;
    } catch (_) {}
    await web.runJavaScript('window.__rakxzFetched?.(${int.tryParse('${file['id']}') ?? 0}, $started);');
  }

  Future<void> download(String message) async {
    final file = jsonDecode(message) as Map<String, dynamic>;
    final link = Uri.tryParse(file['url'] as String? ?? '');
    if (file['data'] == null) {
      if (link != null && link.scheme == 'https') {
        await launchUrl(link, mode: LaunchMode.externalApplication);
      }
      return;
    }
    final name = (file['name'] as String).replaceAll(RegExp(r'[\\/:]'), '_');
    final bytes = base64Decode(file['data'] as String);
    var saved = false;
    try {
      saved = await const MethodChannel('rakxz/download')
              .invokeMethod<bool>('save', {'name': name, 'bytes': bytes}) ??
          false;
    } catch (_) {}
    var notice = 'Tersimpan di folder Download.';
    if (!saved) {
      if (await FilePicker.platform.saveFile(fileName: name, bytes: bytes) == null) return;
      notice = 'File tersimpan.';
    }
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(notice)));
    }
  }

  void remember(String? url) {
    if (url != null && canRemember(Uri.tryParse(url))) widget.prefs.setString(lastUrlKey, url);
  }

  Future<List<String>> pickFiles(FileSelectorParams params) async {
    final result = await FilePicker.platform.pickFiles(
        allowMultiple: params.mode == FileSelectorMode.openMultiple);
    if (result == null) return [];
    return [
      for (final path in result.paths)
        if (path != null) File(path).uri.toString()
    ];
  }

  // Dialog untuk alert/confirm/prompt dari halaman. null = dibatalkan.
  Future<String?> ask(String message, {bool confirm = true, String? input}) {
    final text = TextEditingController(text: input);
    return showDialog<String>(
      context: context,
      builder: (dialog) => AlertDialog(
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(message),
            if (input != null) TextField(controller: text, autofocus: true),
          ],
        ),
        actions: [
          if (confirm)
            TextButton(
                onPressed: () => Navigator.pop(dialog),
                child: const Text('Batal')),
          FilledButton(
              onPressed: () => Navigator.pop(dialog, text.text),
              child: const Text('OK')),
        ],
      ),
    );
  }

  Future<void> back() async {
    if (await web.canGoBack()) {
      await web.goBack();
    } else {
      await SystemNavigator.pop();
    }
  }

  @override
  Widget build(BuildContext context) => PopScope(
        canPop: false,
        onPopInvokedWithResult: (didPop, _) {
          if (!didPop) back();
        },
        child: Scaffold(
          body: SafeArea(
            child: Stack(children: [
              WebViewWidget(controller: web),
              // Tirai pemuatan supaya tema terang website tidak sempat terlihat.
              IgnorePointer(
                ignoring: !covered,
                // Layar loading memudar halus saat halaman sudah siap.
                child: AnimatedSwitcher(
                  duration: const Duration(milliseconds: 350),
                  child: covered
                      ? const TechBackground(key: ValueKey('loading'), child: TechLoader())
                      : const SizedBox.expand(),
                ),
              ),
              if (progress < 100)
                LinearProgressIndicator(
                    value: progress / 100, minHeight: 2, color: blue, backgroundColor: Colors.transparent),
              if (failed)
                TechBackground(
                  child: Center(
                    child: Padding(
                      padding: const EdgeInsets.all(24),
                      child: GlassCard(
                        child: Column(mainAxisSize: MainAxisSize.min, children: [
                          const Text('Koneksi bermasalah. Periksa internet Anda.'),
                          const SizedBox(height: 12),
                          FilledButton(
                              onPressed: () {
                                setState(() => failed = false);
                                web.loadRequest(Uri.parse(dashboard));
                              },
                              child: const Text('Coba lagi')),
                        ]),
                      ),
                    ),
                  ),
                ),
            ]),
          ),
        ),
      );
}
