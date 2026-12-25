import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:app_links/app_links.dart';
import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:webview_flutter_android/webview_flutter_android.dart';

const site = 'https://rakxzstore.my.id';
const host = 'rakxzstore.my.id';
const home = '$site/login';
const dashboard = '$site/dashboard';
const lastUrlKey = 'last_url';
// Harus sama persis dengan Redirect URL di Supabase dan intent-filter Android.
const loginCallback = 'id.web.rakxz.store://login-callback';
const loginStartedKey = 'google_login_started';
const loginPathKey = 'google_login_path';
const background = Color(0xFFF5F3EC);
const surface = Color(0xFFFFFFFF);
const accent = Color(0xFF2450D6);
const yellow = Color(0xFFFFD84D);
const ink = Color(0xFF14141A);

bool isStore(Uri? uri) =>
    uri != null && uri.scheme == 'https' && uri.host == host;

// Halaman yang tidak ada di aplikasi: portfolio (beranda) dan panel admin.
bool isHidden(Uri uri) {
  final path = uri.path.toLowerCase().replaceAll(RegExp(r'(\.html)?/*$'), '');
  return path == '' ||
      path == '/index' ||
      path == '/portfolio' ||
      path == '/admin' ||
      path.endsWith('-admin');
}

bool isAllowed(Uri? uri) => isStore(uri) && !isHidden(uri!);

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final prefs = await SharedPreferences.getInstance();
  final script = await rootBundle.loadString('lib/bridge.js');
  runApp(StoreApp(prefs: prefs, script: script));
}

class StoreApp extends StatelessWidget {
  const StoreApp({super.key, required this.prefs, required this.script});

  final SharedPreferences prefs;
  final String script;

  @override
  Widget build(BuildContext context) => MaterialApp(
        title: 'RAKXZ STORE',
        debugShowCheckedModeBanner: false,
        theme: ThemeData(
          useMaterial3: true,
          colorScheme: ColorScheme.fromSeed(
              seedColor: accent, brightness: Brightness.light),
          scaffoldBackgroundColor: background,
        ),
        home: StorePage(prefs: prefs, script: script),
      );
}

class StorePage extends StatefulWidget {
  const StorePage({super.key, required this.prefs, required this.script});

  final SharedPreferences prefs;
  final String script;

  @override
  State<StorePage> createState() => _StorePageState();
}

class _StorePageState extends State<StorePage> {
  late final WebViewController web;
  int progress = 0;
  bool failed = false;
  StreamSubscription<Uri>? links;

  @override
  void initState() {
    super.initState();
    web = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setBackgroundColor(background)
      ..setNavigationDelegate(NavigationDelegate(
        onProgress: (value) => setState(() => progress = value),
        onPageStarted: (url) {
          setState(() => failed = false);
          leaveHidden(url);
        },
        onPageFinished: (url) {
          remember(url);
          if (isAllowed(Uri.tryParse(url))) web.runJavaScript(widget.script);
        },
        onUrlChange: (change) {
          leaveHidden(change.url);
          remember(change.url);
        },
        onWebResourceError: (error) {
          if (error.isForMainFrame ?? false) setState(() => failed = true);
        },
        onNavigationRequest: (request) {
          final uri = Uri.tryParse(request.url);
          if (!request.isMainFrame) return NavigationDecision.navigate;
          if (uri != null && isGoogleLogin(uri)) {
            googleLogin(uri);
          } else if (isStore(uri)) {
            if (!isHidden(uri!)) return NavigationDecision.navigate;
            web.loadRequest(Uri.parse(dashboard));
          } else if (uri != null &&
              ['https', 'whatsapp', 'tg', 'mailto', 'tel'].contains(uri.scheme)) {
            launchUrl(uri, mode: LaunchMode.externalApplication);
          }
          return NavigationDecision.prevent;
        },
      ))
      ..addJavaScriptChannel('RakxzDownload',
          onMessageReceived: (message) => download(message.message))
      ..setOnJavaScriptAlertDialog((request) async {
        await ask(request.message, confirm: false);
      })
      ..setOnJavaScriptConfirmDialog(
          (request) async => await ask(request.message) != null)
      ..setOnJavaScriptTextInputDialog((request) async =>
          await ask(request.message, input: request.defaultText ?? '') ?? '');

    final platform = web.platform;
    if (platform is AndroidWebViewController) {
      platform.setOnShowFileSelector(pickFiles);
    }

    // Buka lagi halaman terakhir setelah aplikasi ditutup.
    final saved = widget.prefs.getString(lastUrlKey);
    final start =
        saved != null && isAllowed(Uri.tryParse(saved)) ? saved : home;
    web.loadRequest(Uri.parse(start));

    // Hasil login Google kembali ke aplikasi lewat tautan ini.
    links = AppLinks().uriLinkStream.listen(finishLogin);
  }

  @override
  void dispose() {
    links?.cancel();
    super.dispose();
  }

  bool isGoogleLogin(Uri uri) =>
      uri.scheme == 'https' &&
      uri.host.endsWith('.supabase.co') &&
      uri.path == '/auth/v1/authorize' &&
      uri.queryParameters['provider'] == 'google';

  // Google menolak WebView, jadi halaman loginnya dibuka di browser HP.
  Future<void> googleLogin(Uri uri) async {
    final back = Uri.tryParse(uri.queryParameters['redirect_to'] ?? '');
    await widget.prefs.setString(loginPathKey,
        back != null && back.path == '/catatnokos' ? '/catatnokos' : '/dashboard');
    await widget.prefs
        .setInt(loginStartedKey, DateTime.now().millisecondsSinceEpoch);
    final target = uri.replace(queryParameters: {
      ...uri.queryParameters,
      'redirect_to': loginCallback,
    });
    await launchUrl(target, mode: LaunchMode.externalApplication);
    await web.reload(); // tombol Google bisa dipakai lagi kalau login dibatalkan
  }

  Future<void> finishLogin(Uri uri) async {
    if (!uri.toString().startsWith(loginCallback)) return;
    // Hanya diterima kalau login memang dimulai dari aplikasi ini, maks 10 menit.
    final started = widget.prefs.getInt(loginStartedKey) ?? 0;
    final age = DateTime.now().millisecondsSinceEpoch - started;
    if (age > const Duration(minutes: 10).inMilliseconds) return;
    await widget.prefs.remove(loginStartedKey);

    final result = '${uri.query}&${uri.fragment}';
    if (result.contains('error=')) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Login Google dibatalkan atau gagal.')));
      }
      return;
    }
    final path = widget.prefs.getString(loginPathKey) ?? '/dashboard';
    await web.loadRequest(Uri.parse('$site$path').replace(
        query: uri.hasQuery ? uri.query : null,
        fragment: uri.hasFragment ? uri.fragment : null));
  }

  void leaveHidden(String? url) {
    final uri = url == null ? null : Uri.tryParse(url);
    if (isStore(uri) && isHidden(uri!)) web.loadRequest(Uri.parse(dashboard));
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
    final path = await FilePicker.platform.saveFile(
        fileName: (file['name'] as String).replaceAll(RegExp(r'[\\/:]'), '_'),
        bytes: base64Decode(file['data'] as String));
    if (path != null && mounted) {
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('File tersimpan.')));
    }
  }

  void remember(String? url) {
    // Alamat yang berisi token login tidak pernah disimpan.
    if (url != null &&
        !url.contains('access_token') &&
        !url.contains('code=') &&
        isAllowed(Uri.tryParse(url))) {
      widget.prefs.setString(lastUrlKey, url);
    }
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
        backgroundColor: surface,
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
          appBar: AppBar(
            backgroundColor: yellow,
            foregroundColor: ink,
            toolbarHeight: 48,
            shape: const Border(bottom: BorderSide(color: ink, width: 2)),
            title: const Text('RAKXZ STORE',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
            actions: [
              IconButton(
                  tooltip: 'Muat ulang',
                  onPressed: () => web.reload(),
                  icon: const Icon(Icons.refresh)),
            ],
          ),
          body: SafeArea(
            top: false,
            child: Column(
              children: [
                if (progress < 100)
                  LinearProgressIndicator(
                      value: progress / 100, minHeight: 3, color: accent),
                if (failed)
                  const Padding(
                    padding: EdgeInsets.all(12),
                    child: Text(
                        'Koneksi bermasalah. Periksa internet lalu muat ulang.'),
                  ),
                Expanded(child: WebViewWidget(controller: web)),
              ],
            ),
          ),
        ),
      );
}
