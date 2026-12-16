import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:webview_flutter/webview_flutter.dart';

const blue = Color(0xFF1769E8);
const navy = Color(0xFF102A56);
const site = 'https://rakxzstore.my.id/catatnokos.html';

void main() => runApp(const CatatNokosApp());

class CatatNokosApp extends StatelessWidget {
  const CatatNokosApp({super.key});

  @override
  Widget build(BuildContext context) => MaterialApp(
    title: 'Catat Nokos',
    debugShowCheckedModeBanner: false,
    theme: ThemeData(
      useMaterial3: true,
      colorScheme: ColorScheme.fromSeed(seedColor: blue),
      scaffoldBackgroundColor: const Color(0xFFF5F7FB),
      appBarTheme: const AppBarTheme(
        backgroundColor: Colors.white,
        foregroundColor: navy,
        elevation: 0,
        centerTitle: false,
        surfaceTintColor: Colors.white,
      ),
    ),
    home: const CatatNokosHome(),
  );
}

class CatatNokosHome extends StatefulWidget {
  const CatatNokosHome({super.key});

  @override
  State<CatatNokosHome> createState() => _CatatNokosHomeState();
}

class _CatatNokosHomeState extends State<CatatNokosHome> {
  WebViewController? _controller;
  bool _loading = true;
  int _progress = 0;

  @override
  void initState() {
    super.initState();
    if (!kIsWeb) {
      _controller = WebViewController()
        ..setJavaScriptMode(JavaScriptMode.unrestricted)
        ..setBackgroundColor(const Color(0xFFF5F7FB))
        ..setNavigationDelegate(
          NavigationDelegate(
            onProgress: (value) {
              if (mounted) setState(() => _progress = value);
            },
            onPageStarted: (_) {
              if (mounted) setState(() => _loading = true);
            },
            onPageFinished: (_) {
              if (mounted) setState(() {
                _loading = false;
                _progress = 100;
              });
            },
            onWebResourceError: (_) {
              if (mounted) setState(() => _loading = false);
            },
          ),
        )
        ..loadRequest(Uri.parse(site));
    }
  }

  Future<void> _openWebVersion() async {
    await launchUrl(Uri.parse(site), mode: LaunchMode.platformDefault);
  }

  Future<bool> _handleBack() async {
    final controller = _controller;
    if (controller != null && await controller.canGoBack()) {
      await controller.goBack();
      return false;
    }
    return true;
  }

  @override
  Widget build(BuildContext context) => WillPopScope(
    onWillPop: _handleBack,
    child: Scaffold(
      appBar: AppBar(
        title: const Row(
          children: [
            Icon(Icons.fact_check_rounded, color: blue, size: 27),
            SizedBox(width: 10),
            Text('Catat Nokos',
              style: TextStyle(fontWeight: FontWeight.w800, fontSize: 19)),
          ],
        ),
        actions: [
          if (!kIsWeb)
            IconButton(
              tooltip: 'Muat ulang',
              onPressed: () => _controller?.reload(),
              icon: const Icon(Icons.refresh_rounded),
            ),
          const SizedBox(width: 6),
        ],
      ),
      body: kIsWeb
          ? _buildWebFallback()
          : Stack(
              children: [
                if (_controller != null)
                  WebViewWidget(controller: _controller!),
                if (_loading)
                  Align(
                    alignment: Alignment.topCenter,
                    child: LinearProgressIndicator(
                      value: _progress == 0 ? null : _progress / 100,
                      minHeight: 2,
                      backgroundColor: const Color(0xFFE8EEF8),
                      color: blue,
                    ),
                  ),
              ],
            ),
    ),
  );

  Widget _buildWebFallback() => Center(
    child: Padding(
      padding: const EdgeInsets.all(28),
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 380),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 76,
              height: 76,
              decoration: BoxDecoration(
                color: const Color(0xFFE8F0FF),
                borderRadius: BorderRadius.circular(24),
              ),
              child: const Icon(Icons.fact_check_rounded, color: blue, size: 42),
            ),
            const SizedBox(height: 20),
            const Text('Catat Nokos',
              style: TextStyle(color: navy, fontSize: 25, fontWeight: FontWeight.w900)),
            const SizedBox(height: 8),
            const Text(
              'Buka halaman pencatatan untuk mulai mengelola data nokos.',
              textAlign: TextAlign.center,
              style: TextStyle(color: Color(0xFF68758B), height: 1.5),
            ),
            const SizedBox(height: 22),
            SizedBox(
              width: double.infinity,
              height: 52,
              child: FilledButton.icon(
                onPressed: _openWebVersion,
                icon: const Icon(Icons.open_in_new_rounded),
                label: const Text('BUKA CATAT NOKOS'),
              ),
            ),
          ],
        ),
      ),
    ),
  );
}
