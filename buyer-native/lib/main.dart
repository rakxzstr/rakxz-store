import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import 'fx.dart';
import 'gates.dart';
import 'login.dart';
import 'store.dart';

// Sama dengan public/supabase-config.js di website (kunci publik).
const supabaseUrl = 'https://ngkfuwkycldpylgdpdis.supabase.co';
const supabaseKey = 'sb_publishable_Rt1sYChTip0MlAQfV2dWzQ_LbeeCMSH';
const signedInKey = 'signed_in';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  // Sesi disimpan dan diperbarui oleh website saja. Kalau dua pihak memakai
  // refresh token yang sama, Supabase mencabut sesinya.
  await Supabase.initialize(
    url: supabaseUrl,
    publishableKey: supabaseKey,
    authOptions: const FlutterAuthClientOptions(localStorage: EmptyLocalStorage(), autoRefreshToken: false),
  );
  final prefs = await SharedPreferences.getInstance();
  if (prefs.getBool('dark') ?? false) themeMode.value = ThemeMode.dark;
  final scripts = [
    await rootBundle.loadString('lib/bridge.js'),
    await rootBundle.loadString('lib/glass.js'),
  ];
  runApp(RakxzApp(prefs: prefs, scripts: scripts));
}

class RakxzApp extends StatefulWidget {
  const RakxzApp({super.key, required this.prefs, required this.scripts});
  final SharedPreferences prefs;
  final List<String> scripts;
  @override
  State<RakxzApp> createState() => _RakxzAppState();
}

class _RakxzAppState extends State<RakxzApp> {
  late final StreamSubscription<AuthState> _subscription;
  late bool _signedIn = widget.prefs.getBool(signedInKey) ?? false;
  Map<String, dynamic>? _session;

  @override
  void initState() {
    super.initState();
    _subscription = Supabase.instance.client.auth.onAuthStateChange.listen(
      (state) {
        final session = state.session;
        if (state.event != AuthChangeEvent.signedIn || session == null || _signedIn) return;
        widget.prefs.setBool(signedInKey, true);
        setState(() {
          _session = session.toJson();
          _signedIn = true;
        });
      },
      onError: (Object error) => debugPrint('Auth: $error'),
    );
  }

  @override
  void dispose() {
    _subscription.cancel();
    super.dispose();
  }

  void _logout() {
    widget.prefs.setBool(signedInKey, false);
    setState(() {
      _session = null;
      _signedIn = false;
    });
  }

  @override
  Widget build(BuildContext context) => ValueListenableBuilder<ThemeMode>(
        valueListenable: themeMode,
        builder: (context, mode, _) => MaterialApp(
        title: 'RAKXZ STORE',
        debugShowCheckedModeBanner: false,
        theme: appTheme(Brightness.light),
        darkTheme: appTheme(Brightness.dark),
        themeMode: mode,
        // Ikon status bar mengikuti terang atau gelap.
        builder: (context, child) => AnnotatedRegion<SystemUiOverlayStyle>(
          value: (mode == ThemeMode.dark ? SystemUiOverlayStyle.light : SystemUiOverlayStyle.dark)
              .copyWith(statusBarColor: pageColor, systemNavigationBarColor: pageColor),
          child: ColoredBox(color: pageColor, child: child),
        ),
        // Pembaruan wajib dulu, baru login atau toko.
        home: UpdateGate(
          child: _signedIn
              ? StorePage(prefs: widget.prefs, scripts: widget.scripts, session: _session, onLogout: _logout)
              : const Splash(child: LoginPage()),
        ),
        ),
      );
}

/// Animasi pembuka singkat sebelum layar login.
class Splash extends StatefulWidget {
  const Splash({super.key, required this.child});
  final Widget child;
  @override
  State<Splash> createState() => _SplashState();
}

class _SplashState extends State<Splash> {
  static bool shown = false; // sekali saja tiap aplikasi dibuka
  Timer? timer;

  @override
  void initState() {
    super.initState();
    if (!shown) {
      timer = Timer(const Duration(milliseconds: 1200), () => setState(() => shown = true));
    }
  }

  @override
  void dispose() {
    timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) =>
      shown ? widget.child : const Scaffold(body: TechBackground(child: TechLoader()));
}
