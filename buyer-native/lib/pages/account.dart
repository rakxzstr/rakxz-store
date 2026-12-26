import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../api.dart';
import '../ui.dart';

class AccountPage extends StatefulWidget {
  const AccountPage({super.key});
  @override
  State<AccountPage> createState() => _AccountPageState();
}

class _AccountPageState extends State<AccountPage> {
  final _name = TextEditingController();
  final _phone = TextEditingController();
  final _password = TextEditingController();
  final _again = TextEditingController();
  String _email = '';
  bool _loaded = false;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    for (final controller in [_name, _phone, _password, _again]) {
      controller.dispose();
    }
    super.dispose();
  }

  Future<void> _load() async {
    try {
      final profile = (await Api.get('buyer-profile'))['profile'] as Map<String, dynamic>;
      if (!mounted) return;
      setState(() {
        _email = '${profile['email'] ?? ''}';
        _name.text = '${profile['display_name'] ?? ''}';
        _phone.text = '${profile['phone_number'] ?? ''}';
        _loaded = true;
      });
    } catch (error) {
      if (mounted) toast(context, '$error');
    }
  }

  Future<void> _save() async {
    setState(() => _busy = true);
    try {
      await Api.post('buyer-profile', {'display_name': _name.text.trim(), 'phone_number': _phone.text.trim()});
      if (mounted) toast(context, 'Profil disimpan.');
    } catch (error) {
      if (mounted) toast(context, '$error');
    }
    if (mounted) setState(() => _busy = false);
  }

  Future<void> _changePassword() async {
    if (_password.text.length < 8) return toast(context, 'Password minimal 8 karakter.');
    if (_password.text != _again.text) return toast(context, 'Konfirmasi password tidak cocok.');
    setState(() => _busy = true);
    try {
      await Supabase.instance.client.auth.updateUser(UserAttributes(password: _password.text));
      _password.clear();
      _again.clear();
      if (mounted) toast(context, 'Password diperbarui.');
    } on AuthException catch (error) {
      if (mounted) toast(context, error.message);
    } catch (_) {
      if (mounted) toast(context, 'Gagal mengganti password.');
    }
    if (mounted) setState(() => _busy = false);
  }

  @override
  Widget build(BuildContext context) {
    return PageList(children: [
      if (!_loaded) const LinearProgressIndicator(),
      Box(
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          const Title2('Profil'),
          Note(_email),
          const SizedBox(height: 8),
          TextField(controller: _name, maxLength: 60, decoration: const InputDecoration(labelText: 'Nama tampilan')),
          TextField(
            controller: _phone,
            keyboardType: TextInputType.phone,
            decoration: const InputDecoration(labelText: 'Nomor handphone'),
          ),
          const SizedBox(height: 12),
          FilledButton(onPressed: _loaded && !_busy ? _save : null, child: const Text('Simpan profil')),
        ]),
      ),
      Box(
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          const Title2('Ganti password'),
          TextField(controller: _password, obscureText: true, decoration: const InputDecoration(labelText: 'Password baru')),
          const SizedBox(height: 12),
          TextField(controller: _again, obscureText: true, decoration: const InputDecoration(labelText: 'Ulangi password baru')),
          const SizedBox(height: 12),
          OutlinedButton(onPressed: _busy ? null : _changePassword, child: const Text('Ganti password')),
        ]),
      ),
      OutlinedButton.icon(
        onPressed: () async {
          if (await confirm(context, 'Keluar', 'Keluar dari akun ini?', yes: 'Keluar')) {
            await Api.onUnauthorized();
          }
        },
        icon: const Icon(Icons.logout),
        label: const Text('Keluar'),
      ),
    ]);
  }
}
