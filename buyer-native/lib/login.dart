import 'package:flutter/material.dart';
import 'package:google_sign_in/google_sign_in.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:url_launcher/url_launcher.dart';

import 'fx.dart';
import 'site.dart';

class LoginPage extends StatefulWidget {
  const LoginPage({super.key});
  @override
  State<LoginPage> createState() => _LoginPageState();
}

class _LoginPageState extends State<LoginPage> {
  final _email = TextEditingController();
  final _password = TextEditingController();
  bool _busy = false;
  bool _hidden = true;
  String _error = '';

  static const _googleWebClientId = '396519841869-cmjd159u7pver77d8m12b5clvlcnhi0c.apps.googleusercontent.com';
  final GoogleSignIn _googleSignIn = GoogleSignIn(
    serverClientId: _googleWebClientId,
    scopes: const ['email'],
  );

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _run(Future<void> Function() action) async {
    setState(() {
      _busy = true;
      _error = '';
    });
    try {
      await action();
    } on AuthException catch (error) {
      _error = error.message.toLowerCase().contains('invalid login') ? 'Email atau password salah.' : error.message;
    } catch (_) {
      _error = 'Login gagal. Periksa internet Anda.';
    }
    if (mounted) setState(() => _busy = false);
  }

  void _emailLogin() {
    final email = _email.text.trim();
    if (!email.contains('@') || _password.text.isEmpty) {
      setState(() => _error = 'Isi email dan password. Login dengan username belum bisa di aplikasi.');
      return;
    }
    _run(() async {
      await Supabase.instance.client.auth.signInWithPassword(email: email, password: _password.text);
    });
  }

  void _googleLogin() => _run(() async {
        final account = await _googleSignIn.signIn();
        if (account == null) return;
        final authentication = await account.authentication;
        final idToken = authentication.idToken;
        if (idToken == null || idToken.isEmpty) {
          throw const AuthException('Token Google tidak tersedia. Periksa konfigurasi OAuth Android.');
        }
        await Supabase.instance.client.auth.signInWithIdToken(
          provider: OAuthProvider.google,
          idToken: idToken,
        );
      });

  void _open(String path) => launchUrl(Uri.parse('$site$path'), mode: LaunchMode.externalApplication);

  @override
  Widget build(BuildContext context) => Scaffold(
        body: TechBackground(
          child: SafeArea(
            child: Center(
              child: SingleChildScrollView(
                padding: const EdgeInsets.all(20),
                child: TweenAnimationBuilder<double>(
                  tween: Tween(begin: 0, end: 1),
                  duration: const Duration(milliseconds: 700),
                  curve: Curves.easeOutCubic,
                  builder: (context, v, child) => Opacity(
                    opacity: v,
                    child: Transform.translate(offset: Offset(0, 30 * (1 - v)), child: child),
                  ),
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 420),
                    child: Column(children: [
                      const OrbitLogo(),
                      const SizedBox(height: 14),
                      const Text('RAKXZ STORE',
                          style: TextStyle(fontSize: 28, fontWeight: FontWeight.w900, letterSpacing: 2)),
                      Text('Masuk dengan akun yang sama seperti di website.',
                          style: TextStyle(color: Theme.of(context).colorScheme.onSurfaceVariant)),
                      const SizedBox(height: 20),
                      GlassCard(
                        child: AutofillGroup(
                          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                            TextField(
                              controller: _email,
                              keyboardType: TextInputType.emailAddress,
                              autofillHints: const [AutofillHints.email],
                              decoration: const InputDecoration(labelText: 'Email', prefixIcon: Icon(Icons.mail_outline)),
                            ),
                            const SizedBox(height: 12),
                            TextField(
                              controller: _password,
                              obscureText: _hidden,
                              autofillHints: const [AutofillHints.password],
                              onSubmitted: (_) => _emailLogin(),
                              decoration: InputDecoration(
                                labelText: 'Password',
                                prefixIcon: const Icon(Icons.lock_outline),
                                suffixIcon: IconButton(
                                  tooltip: _hidden ? 'Tampilkan password' : 'Sembunyikan password',
                                  icon: Icon(_hidden ? Icons.visibility : Icons.visibility_off),
                                  onPressed: () => setState(() => _hidden = !_hidden),
                                ),
                              ),
                            ),
                            if (_error.isNotEmpty)
                              Padding(
                                padding: const EdgeInsets.only(top: 10),
                                child: Text(_error, style: const TextStyle(color: Color(0xFFFF8A80))),
                              ),
                            const SizedBox(height: 16),
                            FilledButton(
                                onPressed: _busy ? null : _emailLogin, child: Text(_busy ? 'Memproses...' : 'Masuk')),
                            const SizedBox(height: 10),
                            OutlinedButton.icon(
                                onPressed: _busy ? null : _googleLogin,
                                icon: const Icon(Icons.g_mobiledata, size: 28),
                                label: const Text('Login dengan Google')),
                          ]),
                        ),
                      ),
                      TextButton(onPressed: () => _open('/register'), child: const Text('Belum punya akun? Daftar')),
                      TextButton(onPressed: () => _open('/reset-password'), child: const Text('Lupa password?')),
                    ]),
                  ),
                ),
              ),
            ),
          ),
        ),
      );
}
