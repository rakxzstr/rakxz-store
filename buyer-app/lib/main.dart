import 'dart:io';

import 'package:file_selector/file_selector.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:webview_flutter_android/webview_flutter_android.dart';

const host = 'rakxzstore.my.id';
const startUrl = 'https://$host/login';
const navy = Color(0xFF0B1F3A);

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const MaterialApp(
    title: 'RAKXZ Store',
    debugShowCheckedModeBanner: false,
    home: BuyerPage(),
  ));
}

/// Semua halaman yang namanya mengandung "admin" tidak boleh dibuka.
bool isAdminPage(Uri uri) =>
    uri.pathSegments.any((s) => s.toLowerCase().contains('admin'));

class BuyerPage extends StatefulWidget {
  const BuyerPage({super.key});

  @override
  State<BuyerPage> createState() => _BuyerPageState();
}

class _BuyerPageState extends State<BuyerPage> {
  late final WebViewController _web;
  int _progress = 0;
  bool _error = false;

  @override
  void initState() {
    super.initState();
    _web = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setNavigationDelegate(NavigationDelegate(
        onProgress: (p) {
          if (mounted) setState(() => _progress = p);
        },
        onPageStarted: (_) {
          if (mounted) setState(() => _error = false);
        },
        onNavigationRequest: _onNavigate,
        onUrlChange: (change) {
          final uri = Uri.tryParse(change.url ?? '');
          if (uri != null && uri.host == host && isAdminPage(uri)) {
            _web.loadRequest(Uri.parse(startUrl));
          }
        },
        onWebResourceError: (e) {
          if (mounted && e.isForMainFrame == true) {
            setState(() => _error = true);
          }
        },
      ))
      ..loadRequest(Uri.parse(startUrl));

    // Upload file (misalnya di Live Chat).
    final platform = _web.platform;
    if (Platform.isAndroid && platform is AndroidWebViewController) {
      platform.setOnShowFileSelector((params) async {
        if (params.mode == FileSelectorMode.openMultiple) {
          final files = await openFiles();
          return files.map((f) => Uri.file(f.path).toString()).toList();
        }
        final file = await openFile();
        return file == null ? <String>[] : [Uri.file(file.path).toString()];
      });
    }
  }

  NavigationDecision _onNavigate(NavigationRequest request) {
    final uri = Uri.tryParse(request.url);
    if (uri == null) return NavigationDecision.prevent;
    if (uri.scheme == 'https' && uri.host == host) {
      return isAdminPage(uri)
          ? NavigationDecision.prevent
          : NavigationDecision.navigate;
    }
    // Frame di dalam halaman tetap dimuat di WebView.
    if (!request.isMainFrame) return NavigationDecision.navigate;
    // WhatsApp, Telegram, pembayaran, dll. dibuka di aplikasi luar.
    launchUrl(uri, mode: LaunchMode.externalApplication);
    return NavigationDecision.prevent;
  }

  @override
  Widget build(BuildContext context) => PopScope(
        canPop: false,
        onPopInvokedWithResult: (didPop, _) async {
          if (didPop) return;
          if (await _web.canGoBack()) {
            await _web.goBack();
          } else {
            await SystemNavigator.pop();
          }
        },
        child: Scaffold(
          backgroundColor: navy,
          body: SafeArea(
            child: Stack(children: [
              WebViewWidget(controller: _web),
              if (_progress < 100) LinearProgressIndicator(value: _progress / 100),
              if (_error)
                Positioned.fill(
                  child: ColoredBox(
                    color: Colors.white,
                    child: Center(
                      child: FilledButton(
                        onPressed: () {
                          setState(() => _error = false);
                          _web.loadRequest(Uri.parse(startUrl));
                        },
                        child: const Text('Koneksi bermasalah. Coba lagi'),
                      ),
                    ),
                  ),
                ),
            ]),
          ),
        ),
      );
}
