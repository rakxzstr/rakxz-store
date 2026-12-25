import 'dart:io';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:webview_flutter_android/webview_flutter_android.dart';

const home = 'https://rakxzstore.my.id/admin';
const host = 'rakxzstore.my.id';
const lastUrlKey = 'last_url';
const background = Color(0xFF07111F);
const surface = Color(0xFF0D1B2E);
const accent = Color(0xFF2F8CFF);

bool isAdminSite(Uri? uri) =>
    uri != null && uri.scheme == 'https' && uri.host == host;

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final prefs = await SharedPreferences.getInstance();
  final script = await rootBundle.loadString('lib/restore.js');
  runApp(AdminApp(prefs: prefs, script: script));
}

class AdminApp extends StatelessWidget {
  const AdminApp({super.key, required this.prefs, required this.script});

  final SharedPreferences prefs;
  final String script;

  @override
  Widget build(BuildContext context) => MaterialApp(
        title: 'RAKXZ Admin',
        debugShowCheckedModeBanner: false,
        theme: ThemeData(
          useMaterial3: true,
          colorScheme: ColorScheme.fromSeed(
              seedColor: accent, brightness: Brightness.dark),
          scaffoldBackgroundColor: background,
        ),
        home: AdminPage(prefs: prefs, script: script),
      );
}

class AdminPage extends StatefulWidget {
  const AdminPage({super.key, required this.prefs, required this.script});

  final SharedPreferences prefs;
  final String script;

  @override
  State<AdminPage> createState() => _AdminPageState();
}

class _AdminPageState extends State<AdminPage> {
  late final WebViewController web;
  int progress = 0;
  bool failed = false;

  @override
  void initState() {
    super.initState();
    web = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setBackgroundColor(background)
      ..setNavigationDelegate(NavigationDelegate(
        onProgress: (value) => setState(() => progress = value),
        onPageStarted: (_) => setState(() => failed = false),
        onPageFinished: (url) {
          remember(url);
          if (isAdminSite(Uri.tryParse(url))) web.runJavaScript(widget.script);
        },
        onUrlChange: (change) => remember(change.url),
        onWebResourceError: (error) {
          if (error.isForMainFrame ?? false) setState(() => failed = true);
        },
        onNavigationRequest: (request) {
          final uri = Uri.tryParse(request.url);
          if (!request.isMainFrame || isAdminSite(uri)) {
            return NavigationDecision.navigate;
          }
          if (uri != null && uri.scheme == 'https') {
            launchUrl(uri, mode: LaunchMode.externalApplication);
          }
          return NavigationDecision.prevent;
        },
      ))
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
        saved != null && isAdminSite(Uri.tryParse(saved)) ? saved : home;
    web.loadRequest(Uri.parse(start));
  }

  void remember(String? url) {
    if (url != null && isAdminSite(Uri.tryParse(url))) {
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
            backgroundColor: surface,
            title: const Text('RAKXZ ADMIN',
                style: TextStyle(fontSize: 17, fontWeight: FontWeight.bold)),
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
