import 'dart:async';

import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import 'api.dart';
import 'pages/home.dart';
import 'pages/login.dart';
import 'ui.dart';

// Sama dengan public/supabase-config.js di website (kunci publik).
const supabaseUrl = 'https://ngkfuwkycldpylgdpdis.supabase.co';
const supabaseKey = 'sb_publishable_Rt1sYChTip0MlAQfV2dWzQ_LbeeCMSH';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Supabase.initialize(url: supabaseUrl, publishableKey: supabaseKey);
  final auth = Supabase.instance.client.auth;

  Api.token = () async {
    var session = auth.currentSession;
    if (session != null && session.isExpired) {
      try {
        session = (await auth.refreshSession()).session;
      } catch (_) {}
    }
    return session?.accessToken;
  };
  Api.onUnauthorized = () async {
    try {
      await auth.signOut();
    } catch (_) {}
  };

  runApp(const RakxzApp());
}

class RakxzApp extends StatefulWidget {
  const RakxzApp({super.key});
  @override
  State<RakxzApp> createState() => _RakxzAppState();
}

class _RakxzAppState extends State<RakxzApp> {
  final _navigator = GlobalKey<NavigatorState>();
  late final StreamSubscription<AuthState> _subscription;
  bool _signedIn = Supabase.instance.client.auth.currentSession != null;

  @override
  void initState() {
    super.initState();
    _subscription = Supabase.instance.client.auth.onAuthStateChange.listen(
      (state) {
        final signedIn = state.session != null;
        if (signedIn == _signedIn) return;
        // Tutup halaman yang masih terbuka (mis. Deposit) sebelum berganti akun.
        _navigator.currentState?.popUntil((route) => route.isFirst);
        setState(() => _signedIn = signedIn);
      },
      // Gagal memperbarui sesi (mis. offline) tidak boleh menghentikan aplikasi.
      onError: (Object error) => debugPrint('Auth: $error'),
    );
  }

  @override
  void dispose() {
    _subscription.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => MaterialApp(
        title: 'RAKXZ STORE',
        debugShowCheckedModeBanner: false,
        navigatorKey: _navigator,
        theme: appTheme(),
        home: _signedIn ? const HomePage() : const LoginPage(),
      );
}
