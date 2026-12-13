import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:webview_flutter/webview_flutter.dart';

const appUrl = 'https://rakxzstore.web.id/tokoraka';
const navy = Color(0xFF17243A);
const blue = Color(0xFF2563EB);
const pageBg = Color(0xFFF5F7FB);

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setSystemUIOverlayStyle(const SystemUiOverlayStyle(
    statusBarColor: navy,
    statusBarIconBrightness: Brightness.light,
    systemNavigationBarColor: Colors.white,
    systemNavigationBarIconBrightness: Brightness.dark,
  ));
  runApp(const TokoRakaWebViewApp());
}

class TokoRakaWebViewApp extends StatelessWidget {
  const TokoRakaWebViewApp({super.key});

  @override
  Widget build(BuildContext context) => MaterialApp(
    title: 'Toko Raka',
    debugShowCheckedModeBanner: false,
    theme: ThemeData(
      useMaterial3: true,
      colorScheme: ColorScheme.fromSeed(seedColor: blue),
      scaffoldBackgroundColor: pageBg,
    ),
    home: const TokoRakaWebViewPage(),
  );
}

class TokoRakaWebViewPage extends StatefulWidget {
  const TokoRakaWebViewPage({super.key});

  @override
  State<TokoRakaWebViewPage> createState() => _TokoRakaWebViewPageState();
}

class _TokoRakaWebViewPageState extends State<TokoRakaWebViewPage> {
  late final WebViewController _controller;
  int _progress = 0;
  bool _loading = true;
  bool _hasError = false;
  bool _canGoBack = false;

  @override
  void initState() {
    super.initState();
    _controller = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setBackgroundColor(Colors.white)
      ..setNavigationDelegate(NavigationDelegate(
        onProgress: (progress) {
          if (!mounted) return;
          setState(() {
            _progress = progress;
            _loading = progress < 100;
          });
        },
        onPageStarted: (_) {
          if (!mounted) return;
          setState(() {
            _loading = true;
            _hasError = false;
            _progress = 0;
          });
        },
        onPageFinished: (_) async {
          if (!mounted) return;
          final canBack = await _controller.canGoBack();
          if (!mounted) return;
          setState(() {
            _loading = false;
            _progress = 100;
            _canGoBack = canBack;
          });
        },
        onNavigationRequest: (request) => NavigationDecision.navigate,
        onWebResourceError: (error) {
          if (!mounted || error.isForMainFrame != true) return;
          setState(() {
            _loading = false;
            _hasError = true;
          });
        },
      ))
      ..loadRequest(Uri.parse(appUrl));
  }

  Future<void> _goBack() async {
    if (await _controller.canGoBack()) {
      await _controller.goBack();
      if (!mounted) return;
      setState(() => _canGoBack = true);
    } else {
      SystemNavigator.pop();
    }
  }

  Future<void> _reload() async {
    setState(() {
      _hasError = false;
      _loading = true;
      _progress = 0;
    });
    await _controller.reload();
  }

  @override
  Widget build(BuildContext context) => PopScope(
    canPop: false,
    onPopInvoked: (didPop) {
      if (!didPop) _goBack();
    },
    child: Scaffold(
      backgroundColor: Colors.white,
      body: SafeArea(
        top: false,
        child: Stack(
          children: [
            WebViewWidget(controller: _controller),
            if (_loading)
              Positioned(
                top: 0,
                left: 0,
                right: 0,
                child: LinearProgressIndicator(
                  value: _progress == 0 ? null : _progress / 100,
                  minHeight: 3,
                  backgroundColor: const Color(0xFFE8EEF9),
                  color: blue,
                ),
              ),
            if (_hasError)
              Positioned.fill(
                child: ColoredBox(
                  color: pageBg,
                  child: Center(
                    child: Padding(
                      padding: const EdgeInsets.all(28),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Container(
                            width: 76,
                            height: 76,
                            decoration: BoxDecoration(
                              color: const Color(0xFFEAF1FF),
                              borderRadius: BorderRadius.circular(24),
                            ),
                            child: const Icon(Icons.wifi_off_rounded, size: 38, color: blue),
                          ),
                          const SizedBox(height: 20),
                          const Text(
                            'Tidak dapat terhubung',
                            textAlign: TextAlign.center,
                            style: TextStyle(fontSize: 21, fontWeight: FontWeight.w800, color: navy),
                          ),
                          const SizedBox(height: 8),
                          const Text(
                            'Periksa koneksi internet atau coba beberapa saat lagi.',
                            textAlign: TextAlign.center,
                            style: TextStyle(color: Color(0xFF718096), height: 1.5),
                          ),
                          const SizedBox(height: 22),
                          FilledButton.icon(
                            onPressed: _reload,
                            icon: const Icon(Icons.refresh_rounded),
                            label: const Text('Coba Lagi'),
                            style: FilledButton.styleFrom(
                              backgroundColor: blue,
                              foregroundColor: Colors.white,
                              padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 14),
                              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
            if (_loading && _progress < 35)
              Positioned.fill(
                child: IgnorePointer(
                  child: ColoredBox(
                    color: Colors.white,
                    child: Center(
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Container(
                            width: 78,
                            height: 78,
                            decoration: BoxDecoration(
                              color: const Color(0xFFEAF1FF),
                              borderRadius: BorderRadius.circular(24),
                            ),
                            child: const Icon(Icons.storefront_rounded, size: 42, color: blue),
                          ),
                          const SizedBox(height: 18),
                          const Text(
                            'TOKO RAKA',
                            style: TextStyle(fontSize: 22, fontWeight: FontWeight.w900, letterSpacing: 1.1, color: navy),
                          ),
                          const SizedBox(height: 6),
                          const Text(
                            'Menyiapkan aplikasi...',
                            style: TextStyle(fontSize: 13, color: Color(0xFF718096)),
                          ),
                          const SizedBox(height: 22),
                          const SizedBox(
                            width: 120,
                            child: LinearProgressIndicator(
                              minHeight: 3,
                              backgroundColor: Color(0xFFE8EEF9),
                              color: blue,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
          ],
        ),
      ),
    ),
  );
}
