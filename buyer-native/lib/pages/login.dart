import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../api.dart';
import '../ui.dart';

const loginCallback = 'id.web.rakxz.store://login-callback';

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
      _error = error.message.toLowerCase().contains('invalid login')
          ? 'Email atau password salah.'
          : error.message;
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
        final opened = await Supabase.instance.client.auth.signInWithOAuth(
          OAuthProvider.google,
          redirectTo: loginCallback,
          authScreenLaunchMode: LaunchMode.externalApplication,
        );
        if (!opened) throw const AuthException('Browser tidak bisa dibuka.');
      });

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: PageList(children: [
          const SizedBox(height: 24),
          const Text('RAKXZ STORE', style: TextStyle(fontSize: 30, fontWeight: FontWeight.w900, color: ink)),
          const Note('Masuk dengan akun yang sama seperti di website.'),
          const SizedBox(height: 12),
          Box(
            child: AutofillGroup(
              child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                TextField(
                  controller: _email,
                  keyboardType: TextInputType.emailAddress,
                  autofillHints: const [AutofillHints.email],
                  decoration: const InputDecoration(labelText: 'Email'),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _password,
                  obscureText: _hidden,
                  autofillHints: const [AutofillHints.password],
                  onSubmitted: (_) => _emailLogin(),
                  decoration: InputDecoration(
                    labelText: 'Password',
                    suffixIcon: IconButton(
                      tooltip: _hidden ? 'Tampilkan password' : 'Sembunyikan password',
                      icon: Icon(_hidden ? Icons.visibility : Icons.visibility_off),
                      onPressed: () => setState(() => _hidden = !_hidden),
                    ),
                  ),
                ),
                Note(_error, color: red),
                const SizedBox(height: 8),
                FilledButton(onPressed: _busy ? null : _emailLogin, child: Text(_busy ? 'Memproses...' : 'Masuk')),
                const SizedBox(height: 10),
                OutlinedButton(onPressed: _busy ? null : _googleLogin, child: const Text('Login dengan Google')),
              ]),
            ),
          ),
          TextButton(
            onPressed: () => openLink(context, '$siteUrl/register'),
            child: const Text('Belum punya akun? Daftar di website'),
          ),
          TextButton(
            onPressed: () => openLink(context, '$siteUrl/reset-password'),
            child: const Text('Lupa password? Atur ulang di website'),
          ),
        ]),
      ),
    );
  }
}
