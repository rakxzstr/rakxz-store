import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:intl/intl.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:crypto/crypto.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

const ink = Color(0xFF17243A);
const brand = Color(0xFF2563EB);
const yellow = Color(0xFFEAF1FF);
const cream = Color(0xFFF5F7FB);
const green = Color(0xFF0F9D78);
const red = Color(0xFFDC4C64);
final money = NumberFormat.currency(locale: 'id_ID', symbol: 'Rp ', decimalDigits: 0);
final dates = DateFormat('dd MMM yyyy', 'id_ID');

const supabaseUrl = 'https://vwlhdfuebpmvrdpogeri.supabase.co';
const supabasePublishableKey = 'sb_publishable_935uq6eLJQDggFRxOiJbHg_6LzHJGyc';
const usernameEmailDomain = 'toko-raka.invalid';
String authEmailForUsername(String username) => '$username@$usernameEmailDomain';
final supabase = Supabase.instance.client;

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await initializeDateFormatting('id_ID', null);
  await Supabase.initialize(url: supabaseUrl, publishableKey: supabasePublishableKey);
  runApp(const WarungRakaApp());
}

class WarungRakaApp extends StatelessWidget {
  const WarungRakaApp({super.key});
  @override
  Widget build(BuildContext context) => MaterialApp(
    debugShowCheckedModeBanner: false,
    title: 'Toko Raka',
    theme: ThemeData(
      useMaterial3: true,
      scaffoldBackgroundColor: cream,
      colorScheme: ColorScheme.fromSeed(seedColor: brand, brightness: Brightness.light),
      appBarTheme: const AppBarTheme(
        backgroundColor: cream,
        foregroundColor: ink,
        elevation: 0,
        centerTitle: false,
        surfaceTintColor: Colors.transparent,
        titleTextStyle: TextStyle(
          color: ink,
          fontSize: 20,
          fontWeight: FontWeight.w800,
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: const Color(0xFFF8FAFD),
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 17),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(15),
          borderSide: const BorderSide(color: Color(0xFFE4EAF2)),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(15),
          borderSide: const BorderSide(color: Color(0xFFE4EAF2)),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(15),
          borderSide: const BorderSide(color: brand, width: 1.6),
        ),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: brand,
          foregroundColor: Colors.white,
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
          textStyle: const TextStyle(fontWeight: FontWeight.w800),
        ),
      ),
      navigationBarTheme: const NavigationBarThemeData(
        backgroundColor: Colors.white,
        indicatorColor: Color(0xFFEAF1FF),
        elevation: 0,
      ),
      floatingActionButtonTheme: const FloatingActionButtonThemeData(
        backgroundColor: brand,
        foregroundColor: Colors.white,
        elevation: 2,
      ),
    ),
    home: const AuthGate(),
  );
}

class AuthGate extends StatefulWidget {
  const AuthGate({super.key});
  @override
  State<AuthGate> createState() => _AuthGateState();
}

class _AuthGateState extends State<AuthGate> {
  late final Future<String?> _restoreSession = _getSavedUsername();

  Future<String?> _getSavedUsername() async {
    final session = supabase.auth.currentSession;
    final user = session?.user;
    if (user == null) return null;

    final metadataName = user.userMetadata?['username']?.toString().trim().toLowerCase();
    if (metadataName != null && metadataName.isNotEmpty) return metadataName;

    try {
      final profile = await supabase.from('profiles').select('username')
          .eq('id', user.id).maybeSingle();
      final profileName = profile?['username']?.toString().trim().toLowerCase();
      if (profileName != null && profileName.isNotEmpty) return profileName;
    } catch (_) {}

    final emailName = user.email?.split('@').first.trim().toLowerCase();
    if (emailName != null && emailName.isNotEmpty) return emailName;
    return null;
  }

  @override
  Widget build(BuildContext context) => FutureBuilder<String?>(
    future: _restoreSession,
    builder: (context, snapshot) {
      if (snapshot.connectionState != ConnectionState.done) {
        return const Scaffold(
          body: Center(child: CircularProgressIndicator(color: yellow)),
        );
      }
      final username = snapshot.data;
      if (username == null || username.isEmpty) return const LoginPage();
      return HomePage(username: username);
    },
  );
}

class LoginPage extends StatefulWidget {
  const LoginPage({super.key});
  @override State<LoginPage> createState() => _LoginPageState();
}
class _LoginPageState extends State<LoginPage> {
  final user = TextEditingController();
  final pass = TextEditingController();
  bool hide = true, busy = false;
  String? error;

  Future<void> login() async {
    final username = user.text.trim().toLowerCase();
    final password = pass.text;
    if (username.isEmpty || password.isEmpty) {
      setState(() => error = 'Masukkan username dan password.');
      return;
    }
    setState(() { busy = true; error = null; });
    try {
      await supabase.auth.signInWithPassword(email: authEmailForUsername(username), password: password);
      if (!mounted) return;
      setState(() => busy = false);
      Navigator.pushReplacement(context, MaterialPageRoute(builder: (_) => HomePage(username: username)));
    } on AuthException catch (e) {
      if (!mounted) return;
      setState(() {
        busy = false;
        error = e.message.contains('Invalid login credentials')
            ? 'Username atau password tidak sesuai.' : e.message;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        busy = false;
        error = 'Tidak dapat terhubung. Periksa koneksi internet lalu coba lagi.';
      });
    }
  }

  @override
  void dispose() { user.dispose(); pass.dispose(); super.dispose(); }

  @override
  Widget build(BuildContext context) => Scaffold(
    body: SafeArea(
      child: LayoutBuilder(
        builder: (context, constraints) {
          final wide = constraints.maxWidth >= 760;
          final brandPanel = Container(
            padding: const EdgeInsets.all(30),
            decoration: BoxDecoration(
              gradient: const LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [Color(0xFF2563EB), Color(0xFF173E9C)],
              ),
              borderRadius: BorderRadius.circular(28),
              boxShadow: const [
                BoxShadow(
                  color: Color(0x252563EB),
                  blurRadius: 28,
                  offset: Offset(0, 14),
                ),
              ],
            ),
            child: Column(
              crossAxisAlignment: wide ? CrossAxisAlignment.start : CrossAxisAlignment.center,
              children: [
                Container(
                  width: 66,
                  height: 66,
                  decoration: BoxDecoration(
                    color: Colors.white.withOpacity(.16),
                    borderRadius: BorderRadius.circular(20),
                    border: Border.all(color: Colors.white.withOpacity(.24)),
                  ),
                  child: const Icon(Icons.storefront_rounded, color: Colors.white, size: 36),
                ),
                const SizedBox(height: 22),
                const Text(
                  'TOKO RAKA',
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    color: Colors.white,
                    fontSize: 30,
                    fontWeight: FontWeight.w900,
                    letterSpacing: 1.2,
                  ),
                ),
                const SizedBox(height: 10),
                Text(
                  'Kelola usaha jadi lebih mudah.',
                  textAlign: wide ? TextAlign.left : TextAlign.center,
                  style: const TextStyle(
                    color: Color(0xFFEAF1FF),
                    fontSize: 18,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 8),
                Text(
                  'Catat penjualan, pantau pemasukan, dan kelola produk dalam satu tempat.',
                  textAlign: wide ? TextAlign.left : TextAlign.center,
                  style: const TextStyle(
                    color: Color(0xFFDCE7FF),
                    height: 1.5,
                  ),
                ),
                if (wide) ...[
                  const SizedBox(height: 30),
                  const _LoginFeature(icon: Icons.receipt_long_rounded, label: 'Riwayat transaksi tersusun rapi'),
                  const SizedBox(height: 14),
                  const _LoginFeature(icon: Icons.cloud_done_rounded, label: 'Data tersinkronisasi secara online'),
                  const SizedBox(height: 14),
                  const _LoginFeature(icon: Icons.insights_rounded, label: 'Ringkasan usaha mudah dipantau'),
                ],
              ],
            ),
          );

          final loginCard = Container(
            width: double.infinity,
            constraints: const BoxConstraints(maxWidth: 440),
            padding: const EdgeInsets.all(26),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(24),
              border: Border.all(color: const Color(0xFFE8EDF5)),
              boxShadow: const [
                BoxShadow(
                  color: Color(0x0D17243A),
                  blurRadius: 28,
                  offset: Offset(0, 12),
                ),
              ],
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text(
                  'Selamat datang',
                  style: TextStyle(fontSize: 25, fontWeight: FontWeight.w900, color: ink),
                ),
                const SizedBox(height: 6),
                const Text(
                  'Masuk untuk melanjutkan ke dashboard Toko Raka.',
                  style: TextStyle(color: Color(0xFF718096), height: 1.45),
                ),
                const SizedBox(height: 26),
                TextField(
                  controller: user,
                  textInputAction: TextInputAction.next,
                  autocorrect: false,
                  decoration: const InputDecoration(
                    labelText: 'Username',
                    prefixIcon: Icon(Icons.person_outline_rounded),
                  ),
                ),
                const SizedBox(height: 14),
                TextField(
                  controller: pass,
                  obscureText: hide,
                  onSubmitted: (_) => login(),
                  decoration: InputDecoration(
                    labelText: 'Password',
                    prefixIcon: const Icon(Icons.lock_outline_rounded),
                    suffixIcon: IconButton(
                      tooltip: hide ? 'Tampilkan password' : 'Sembunyikan password',
                      icon: Icon(hide ? Icons.visibility_outlined : Icons.visibility_off_outlined),
                      onPressed: () => setState(() => hide = !hide),
                    ),
                  ),
                ),
                if (error != null) ...[
                  const SizedBox(height: 12),
                  Text(error!, style: const TextStyle(color: red, fontSize: 13)),
                ],
                const SizedBox(height: 22),
                SizedBox(
                  height: 52,
                  child: FilledButton(
                    onPressed: busy ? null : login,
                    child: busy
                        ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                        : const Text('MASUK KE TOKO RAKA'),
                  ),
                ),
                const SizedBox(height: 14),
                Center(
                  child: Wrap(
                    alignment: WrapAlignment.center,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      const Text('Belum punya akun? ', style: TextStyle(color: Color(0xFF718096))),
                      TextButton(
                        onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const RegisterPage())),
                        child: const Text('Daftar sekarang'),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          );

          return Center(
            child: SingleChildScrollView(
              padding: EdgeInsets.all(wide ? 36 : 20),
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 1040),
                child: wide
                    ? Row(
                        crossAxisAlignment: CrossAxisAlignment.center,
                        children: [
                          Expanded(child: brandPanel),
                          const SizedBox(width: 38),
                          Expanded(child: Center(child: loginCard)),
                        ],
                      )
                    : Column(
                        children: [
                          brandPanel,
                          const SizedBox(height: 22),
                          loginCard,
                          const SizedBox(height: 18),
                          const Text(
                            'Toko Raka • Catat • Kelola • Berkembang',
                            style: TextStyle(color: Color(0xFF8994A6), fontSize: 12),
                          ),
                        ],
                      ),
              ),
            ),
          );
        },
      ),
    ),
  );
}

class _LoginFeature extends StatelessWidget {
  final IconData icon;
  final String label;
  const _LoginFeature({required this.icon, required this.label});

  @override
  Widget build(BuildContext context) => Row(
    children: [
      Icon(icon, color: Colors.white, size: 21),
      const SizedBox(width: 12),
      Expanded(
        child: Text(
          label,
          style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w600),
        ),
      ),
    ],
  );
}

class RegisterPage extends StatefulWidget {
  const RegisterPage({super.key});
  @override State<RegisterPage> createState() => _RegisterPageState();
}
class _RegisterPageState extends State<RegisterPage> {
  final username = TextEditingController(), password = TextEditingController(), confirm = TextEditingController();
  bool hidePassword = true, hideConfirm = true, busy = false;
  String? error;

  Future<void> register() async {
    final name = username.text.trim().toLowerCase();
    final pw = password.text;
    if (!RegExp(r'^[a-z0-9_]{3,20}$').hasMatch(name)) {
      setState(() => error = 'Username 3–20 karakter: huruf kecil, angka, atau garis bawah.');
      return;
    }
    if (pw.length < 6) { setState(() => error = 'Password minimal 6 karakter.'); return; }
    if (pw != confirm.text) { setState(() => error = 'Konfirmasi password tidak sama.'); return; }
    setState(() { busy = true; error = null; });
    try {
      final response = await supabase.auth.signUp(
        email: authEmailForUsername(name),
        password: pw,
        data: {'username': name},
      );
      final newUser = response.user;
      if (newUser == null) throw const AuthException('Pendaftaran belum berhasil. Coba lagi.');
      await supabase.from('profiles').insert({'id': newUser.id, 'username': name});
      if (!mounted) return;
      setState(() => busy = false);
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Akun berhasil dibuat. Silakan masuk.')));
      Navigator.pop(context);
    } on AuthException catch (e) {
      if (!mounted) return;
      setState(() { busy = false; error = e.message; });
    } on PostgrestException catch (e) {
      if (!mounted) return;
      setState(() {
        busy = false;
        error = e.code == '23505' ? 'Username sudah digunakan.' : 'Akun dibuat, tetapi profil gagal disimpan.';
      });
    } catch (_) {
      if (!mounted) return;
      setState(() { busy = false; error = 'Pendaftaran gagal. Periksa koneksi internet dan pengaturan Supabase.'; });
    }
  }

  @override
  void dispose() { username.dispose(); password.dispose(); confirm.dispose(); super.dispose(); }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Daftar Akun', style: TextStyle(fontWeight: FontWeight.w900))),
    body: SafeArea(child: ListView(padding: const EdgeInsets.all(24), children: [
      const Icon(Icons.person_add_alt_1_rounded, size: 64, color: green),
      const SizedBox(height: 12),
      const Text('Buat akun Toko Raka', textAlign: TextAlign.center, style: TextStyle(fontSize: 22, fontWeight: FontWeight.w900)),
      const SizedBox(height: 22),
      TextField(controller: username, autocorrect: false, decoration: const InputDecoration(labelText: 'Username', prefixIcon: Icon(Icons.person_outline), helperText: '3–20 karakter, huruf kecil, angka, atau _')),
      const SizedBox(height: 14),
      TextField(controller: password, obscureText: hidePassword, decoration: InputDecoration(labelText: 'Password', prefixIcon: const Icon(Icons.lock_outline), suffixIcon: IconButton(onPressed: () => setState(() => hidePassword = !hidePassword), icon: Icon(hidePassword ? Icons.visibility : Icons.visibility_off)))),
      const SizedBox(height: 14),
      TextField(controller: confirm, obscureText: hideConfirm, onSubmitted: (_) => register(), decoration: InputDecoration(labelText: 'Konfirmasi Password', prefixIcon: const Icon(Icons.lock_reset), suffixIcon: IconButton(onPressed: () => setState(() => hideConfirm = !hideConfirm), icon: Icon(hideConfirm ? Icons.visibility : Icons.visibility_off)))),
      if (error != null) Padding(padding: const EdgeInsets.only(top: 12), child: Text(error!, style: const TextStyle(color: red))),
      const SizedBox(height: 22),
      FilledButton(onPressed: busy ? null : register, style: FilledButton.styleFrom(backgroundColor: brand, foregroundColor: Colors.white, padding: const EdgeInsets.all(16)), child: busy ? const CircularProgressIndicator() : const Text('BUAT AKUN', style: TextStyle(fontWeight: FontWeight.w900))),
      const SizedBox(height: 12),
      const Text('Akun tersimpan online dan dapat digunakan di perangkat lain.', textAlign: TextAlign.center, style: TextStyle(color: Colors.black54, fontSize: 12)),
    ])),
  );
}

// Harga paket top up disalin dari katalog website RAKXZ STORE.
const Map<String, int> websiteProductPrices = {
  "Free Fire 5 Diamond": 1098,
  "Free Fire 10 Diamond": 1890,
  "Free Fire 12 Diamond": 1942,
  "Free Fire 15 Diamond": 2541,
  "Free Fire 20 Diamond": 3476,
  "Free Fire 25 Diamond": 4032,
  "Free Fire 30 Diamond": 4778,
  "Free Fire 40 Diamond": 6269,
  "Free Fire 50 Diamond": 6269,
  "Free Fire 55 Diamond": 7014,
  "Free Fire 60 Diamond": 7760,
  "Free Fire 70 Diamond": 8305,
  "Free Fire 70 Diamond (Pilihan 2)": 8505,
  "Free Fire 75 Diamond": 9232,
  "Free Fire 80 Diamond": 9978,
  "Free Fire 90 Diamond": 11475,
  "Free Fire 95 Diamond": 12237,
  "Free Fire 100 Diamond": 12237,
  "Free Fire 120 Diamond": 14474,
  "Free Fire 130 Diamond": 15965,
  "Free Fire 140 Diamond": 16660,
  "Free Fire 145 Diamond": 17418,
  "Free Fire 150 Diamond": 18201,
  "Free Fire 160 Diamond": 19692,
  "Free Fire 180 Diamond": 21928,
  "Free Fire 190 Diamond": 23210,
  "Free Fire 200 Diamond": 24165,
  "Free Fire 250 Diamond": 30143,
  "Free Fire 280 Diamond": 33025,
  "Free Fire 300 Diamond": 36295,
  "Free Fire 350 Diamond": 41200,
  "Free Fire 355 Diamond": 41200,
  "Free Fire 400 Diamond": 48034,
  "Free Fire 405 Diamond": 47289,
  "Free Fire 425 Diamond": 50193,
  "Free Fire 475 Diamond": 55489,
  "Free Fire 500 Diamond": 58470,
  "Free Fire 510 Diamond": 59961,
  "Free Fire 512 Diamond": 59974,
  "Free Fire 545 Diamond": 63689,
  "Free Fire 565 Diamond": 65725,
  "Free Fire 600 Diamond": 70895,
  "Free Fire 635 Diamond": 73900,
  "Free Fire 720 Diamond": 81475,
  "Free Fire 720 Diamond (Pilihan 2)": 82325,
  "Free Fire 770 Diamond": 88670,
  "Free Fire 790 Diamond": 90250,
  "Free Fire 800 Diamond": 95525,
  "Free Fire 860 Diamond": 98425,
  "Free Fire 925 Diamond": 106925,
  "Free Fire 1000 Diamond": 114775,
  "Free Fire 1075 Diamond": 122950,
  "Free Fire 1080 Diamond": 123768,
  "Free Fire 1200 Diamond": 146980,
  "Free Fire 1440 Diamond": 167025,
  "Free Fire 1450 Diamond": 163825,
  "Free Fire 1875 Diamond": 218180,
  "Free Fire 1975 Diamond": 226825,
  "Free Fire 2000 Diamond": 229387,
  "Free Fire 2180 Diamond": 248730,
  "Free Fire Bulanan + 50 Diamond": 85940,
  "Free Fire Bulanan + 70 Diamond": 88318,
  "Free Fire Mingguan + 520 Diamond": 90167,
  "Free Fire Bulanan + 100 Diamond": 92281,
  "Free Fire Bulanan + 140 Diamond": 97038,
  "Free Fire Bulanan + 210 Diamond": 105758,
  "Free Fire Bulanan + 355 Diamond": 123198,
  "Free Fire Bulanan + 520 Diamond": 144601,
  "ML 5 Diamond": 1885,
  "ML 3 Diamond": 1932,
  "ML 12 Diamond": 3967,
  "ML 15 Diamond": 5018,
  "ML 14 Diamond": 5031,
  "ML 19 Diamond": 6105,
  "ML 17 Diamond": 6333,
  "ML 22 Diamond": 7165,
  "ML 28 Diamond": 8675,
  "ML 30 Diamond": 9905,
  "ML 33 Diamond": 10322,
  "ML 34 Diamond": 10520,
  "ML 36 Diamond": 11322,
  "ML 44 Diamond": 12871,
  "ML 42 Diamond": 12978,
  "ML 45 Diamond": 14025,
  "ML 50 Diamond": 15756,
  "ML 56 Diamond": 16673,
  "ML 59 Diamond": 16750,
  "ML 66 Diamond": 19843,
  "ML 70 Diamond": 20060,
  "ML 67 Diamond": 20368,
  "ML 74 Diamond": 21410,
  "ML 86 Diamond": 23920,
  "ML 85 Diamond": 23940,
  "ML 112 Diamond": 32770,
  "ML 140 Diamond": 41266,
  "ML 170 Diamond": 48474,
  "ML 168 Diamond": 48896,
  "ML 169 Diamond": 48904,
  "ML 172 Diamond": 49951,
  "ML 185 Diamond": 53653,
  "ML 222 Diamond": 63175,
  "ML 240 Diamond": 68759,
  "ML 257 Diamond": 75250,
  "ML 284 Diamond": 81320,
  "ML 296 Diamond": 84501,
  "ML 344 Diamond": 99333,
  "ML 366 Diamond": 99571,
  "ML 355 Diamond": 101948,
  "ML 369 Diamond": 106658,
  "ML 370 Diamond": 106723,
  "ML 408 Diamond": 116836,
  "ML 429 Diamond": 127424,
  "ML 514 Diamond": 148236,
  "ML 568 Diamond": 158958,
  "ML 702 Diamond": 197165,
  "ML 716 Diamond": 201351,
  "ML 875 Diamond": 242501,
  "ML 878 Diamond": 247772,
  "ML 1159 Diamond": 327196,
  "ML 1412 Diamond": 398648,
  "ML 1446 Diamond": 407135,
  "ML 1669 Diamond": 470525,
  "ML 2010 Diamond": 530602,
  "ML 1830 Diamond": 533721,
  "ML 2195 Diamond": 585464,
  "ML 2539 Diamond": 698697,
  "ML 3688 Diamond": 1015145,
  "ML 4394 Diamond": 1071525,
  "ML 4830 Diamond": 1296870,
  "ML 5408 Diamond + Starlight Member": 1603050,
  "ML Weekly Diamond Pass": 31026,
  "ML Weekly Diamond Pass 2x": 61552,
  "ML Coupon Pass": 75991,
  "ML Weekly Diamond Pass 3x": 90650,
  "ML Weekly Diamond Pass 4x": 123104,
  "ML Weekly Diamond Pass 5x": 153630,
  "ML Twilight Pass": 161571,
  "Call of Duty Mobile 26 CP": 4855,
  "Call of Duty Mobile 31 CP": 4855,
  "Call of Duty Mobile 53 CP": 9405,
  "Call of Duty Mobile 63 CP": 9510,
  "Call of Duty Mobile 62 CP": 9515,
  "Call of Duty Mobile 112 CP": 16910,
  "Call of Duty Mobile 128 CP": 18350,
  "Call of Duty Mobile 106 CP": 18510,
  "Call of Duty Mobile 127 CP": 18645,
  "Call of Duty Mobile 165 CP": 25215,
  "Call of Duty Mobile 278 CP": 41144,
  "Call of Duty Mobile 320 CP": 41463,
  "Call of Duty Mobile 264 CP": 41825,
  "Call of Duty Mobile 321 CP": 45425,
  "Call of Duty Mobile 640 CP": 82600,
  "Call of Duty Mobile 528 CP": 83325,
  "Call of Duty Mobile 645 CP": 90499,
  "Call of Duty Mobile 800 CP": 100860,
  "Call of Duty Mobile 1056 CP": 131773,
  "Call of Duty Mobile 1373 CP": 181898,
  "Call of Duty Mobile 1584 CP": 199324,
  "Call of Duty Mobile 2059 CP": 251679,
  "Call of Duty Mobile 2060 CP": 272122,
  "Call of Duty Mobile 2750 CP": 322440,
  "Call of Duty Mobile 2640 CP": 323869,
  "Call of Duty Mobile 3564 CP": 459025,
  "Call of Duty Mobile 5280 CP": 618634,
  "Call of Duty Mobile 10560 CP": 1830025,
  "PUBG Mobile 30 UC": 12480,
  "PUBG Mobile 50 UC": 16456,
  "PUBG Mobile 35 UC": 16600,
  "PUBG Mobile 26 UC": 16792,
  "PUBG Mobile 52 UC": 17136,
  "PUBG Mobile 60 UC": 17137,
  "PUBG Mobile 62 UC": 26820,
  "PUBG Mobile 70 UC": 26830,
  "PUBG Mobile 120 UC": 32782,
  "PUBG Mobile 100 UC": 33220,
  "PUBG Mobile 105 UC": 33230,
  "PUBG Mobile 122 UC": 43490,
  "PUBG Mobile 131 UC": 43890,
  "PUBG Mobile 150 UC": 44155,
  "PUBG Mobile 180 UC": 49008,
  "PUBG Mobile 125 UC": 49496,
  "PUBG Mobile 175 UC": 49620,
  "PUBG Mobile 200 UC": 60345,
  "PUBG Mobile 210 UC": 60545,
  "PUBG Mobile 221 UC": 65985,
  "PUBG Mobile 225 UC": 66010,
  "PUBG Mobile 240 UC": 66035,
  "PUBG Mobile 250 UC": 76435,
  "PUBG Mobile 263 UC": 76935,
  "PUBG Mobile 325 UC": 78961,
  "PUBG Mobile 300 UC": 82325,
  "PUBG Mobile 375 UC": 98065,
  "PUBG Mobile 385 UC": 98565,
  "PUBG Mobile 350 UC": 102245,
  "PUBG Mobile 445 UC": 116105,
  "PUBG Mobile 505 UC": 127710,
  "PUBG Mobile 500 UC": 131995,
  "PUBG Mobile 525 UC": 148785,
  "PUBG Mobile 530 UC": 148985,
  "PUBG Mobile 550 UC": 149185,
  "PUBG Mobile 565 UC": 149385,
  "PUBG Mobile 600 UC": 165425,
  "PUBG Mobile 660 UC": 166480,
  "PUBG Mobile 700 UC": 180515,
  "PUBG Mobile 720 UC": 181915,
  "PUBG Mobile 750 UC": 191915,
  "PUBG Mobile 770 UC": 196905,
  "PUBG Mobile 780 UC": 198005,
  "PUBG Mobile 825 UC": 213295,
  "PUBG Mobile 840 UC": 214695,
  "PUBG Mobile 900 UC": 230585,
  "PUBG Mobile 975 UC": 245425,
  "PUBG Mobile 985 UC": 246825,
  "PUBG Mobile 1000 UC": 256225,
  "PUBG Mobile 1250 UC": 324385,
  "PUBG Mobile 1750 UC": 412575,
  "PUBG Mobile 2500 UC": 591565,
  "PUBG Mobile 3500 UC": 822175,
  "PUBG Mobile 7000 UC": 1456130,
  "Honor of Kings 16 Tokens": 3260,
  "Honor of Kings 80 Tokens": 16344,
  "Honor of Kings 240 Tokens": 49414,
  "Honor of Kings 400 Tokens": 82292,
  "Honor of Kings 560 Tokens": 115362,
  "Honor of Kings 800 Tokens": 164775,
  "Honor of Kings 1.200 Tokens": 247258,
  "Honor of Kings 2.400 Tokens": 494709,
  "Honor of Kings 4.000 Tokens": 824643,
  "Honor of Kings 8.000 Tokens": 1649476,
  "AOV 7 Vouchers": 2200,
  "AOV 40 Vouchers": 8994,
  "AOV 90 Vouchers": 17687,
  "AOV 230 Vouchers": 43818,
  "AOV 470 Vouchers": 85227,
  "AOV 950 Vouchers": 185325,
  "AOV 1430 Vouchers": 249600,
  "AOV 2390 Vouchers": 417325,
  "AOV 4800 Vouchers": 908316,
  "AOV 24050 Vouchers": 4556300,
  "AOV 48200 Vouchers": 9151300,
  "Blood Strike 100 Gold": 13137,
  "Blood Strike 300 Gold": 39450,
  "Blood Strike 500 Gold": 65658,
  "Blood Strike 1.000 Gold": 131377,
  "Blood Strike 2.000 Gold": 262672,
  "Blood Strike 5.000 Gold": 656628,
  "Blood Strike - Strike Pass Elite": 57772,
  "Blood Strike - Strike Pass Elite+": 129568,
  "FC Mobile 40 FC Points": 6159,
  "FC Mobile 39 Silver": 6476,
  "FC Mobile 100 FC Points": 14520,
  "FC Mobile 99 Silver": 15500,
  "FC Mobile 520 FC Points": 70649,
  "FC Mobile 499 Silver": 75772,
  "FC Mobile 1.070 FC Points": 142263,
  "FC Mobile 999 Silver": 152490,
  "FC Mobile 2.200 FC Points": 294238,
  "FC Mobile 1.999 Silver": 312955,
  "FC Mobile 5.750 FC Points": 714777,
  "FC Mobile 4.999 Silver": 759983,
  "FC Mobile 12.000 FC Points": 1430463,
  "Delta Force 18 Delta Coins": 4246,
  "Delta Force 30 Delta Coins": 7276,
  "Delta Force 60 Delta Coins": 14451,
  "Delta Force 300 Delta Coins": 72631,
  "Delta Force 420 Delta Coins": 103853,
  "Delta Force 680 Delta Coins": 143344,
  "Delta Force 1.280 Delta Coins": 286057,
  "Delta Force 1.680 Delta Coins": 360680,
  "Delta Force 3.280 Delta Coins": 725905,
  "Delta Force 6.480 Delta Coins": 1436043,
  "Delta Force 12.960 Delta Coins": 3283333,
  "Delta Force 19.440 Delta Coins": 4925189,
  "SYAM Member 1 Hari": 3000,
  "SYAM Member 7 Hari": 15000,
  "SYAM Member 30 Hari": 25000,
  "SYAM FULL UP (PERMANENT)": 40000,
  "SYAM Member Custom 1 Hari": 3000,
  "SYAM Member Custom 2 Hari": 6000,
  "SYAM Member Custom 3 Hari": 9000,
  "SYAM Member Custom 4 Hari": 12000,
  "SYAM Member Custom 5 Hari": 15000,
  "SYAM Member Custom 6 Hari": 18000,
  "SYAM Member Custom 7 Hari": 21000,
  "SYAM Member Custom 8 Hari": 24000,
  "SYAM Member Custom 9 Hari": 27000,
  "SYAM Member Custom 10 Hari": 30000,
  "SYAM Member Custom 11 Hari": 33000,
  "SYAM Member Custom 12 Hari": 36000,
  "SYAM Member Custom 13 Hari": 39000,
  "SYAM Member Custom 14 Hari": 42000,
  "SYAM Member Custom 15 Hari": 45000,
  "SYAM Member Custom 16 Hari": 48000,
  "SYAM Member Custom 17 Hari": 51000,
  "SYAM Member Custom 18 Hari": 54000,
  "SYAM Member Custom 19 Hari": 57000,
  "SYAM Member Custom 20 Hari": 60000,
  "SYAM Member Custom 21 Hari": 63000,
  "SYAM Member Custom 22 Hari": 66000,
  "SYAM Member Custom 23 Hari": 69000,
  "SYAM Member Custom 24 Hari": 72000,
  "SYAM Member Custom 25 Hari": 75000,
  "SYAM Member Custom 26 Hari": 78000,
  "SYAM Member Custom 27 Hari": 81000,
  "SYAM Member Custom 28 Hari": 84000,
  "SYAM Member Custom 29 Hari": 87000,
  "SYAM Member Custom 30 Hari": 90000,
  "VORCELIGHT Member 30 Hari": 20000,
  "VORCELIGHT FULL UP PERMANEN": 30000,
  "Nokos Whatsapp Indonesia": 5000,
};
final List<String> websiteProducts = [
  ...websiteProductPrices.keys,
  "SYAM Member 1 Hari",
  "SYAM Member 7 Hari",
  "SYAM Member 30 Hari",
  "SYAM FULL UP (PERMANENT)",
  "SYAM Member Custom 1 Hari",
  "SYAM Member Custom 2 Hari",
  "SYAM Member Custom 3 Hari",
  "SYAM Member Custom 4 Hari",
  "SYAM Member Custom 5 Hari",
  "SYAM Member Custom 6 Hari",
  "SYAM Member Custom 7 Hari",
  "SYAM Member Custom 8 Hari",
  "SYAM Member Custom 9 Hari",
  "SYAM Member Custom 10 Hari",
  "SYAM Member Custom 11 Hari",
  "SYAM Member Custom 12 Hari",
  "SYAM Member Custom 13 Hari",
  "SYAM Member Custom 14 Hari",
  "SYAM Member Custom 15 Hari",
  "SYAM Member Custom 16 Hari",
  "SYAM Member Custom 17 Hari",
  "SYAM Member Custom 18 Hari",
  "SYAM Member Custom 19 Hari",
  "SYAM Member Custom 20 Hari",
  "SYAM Member Custom 21 Hari",
  "SYAM Member Custom 22 Hari",
  "SYAM Member Custom 23 Hari",
  "SYAM Member Custom 24 Hari",
  "SYAM Member Custom 25 Hari",
  "SYAM Member Custom 26 Hari",
  "SYAM Member Custom 27 Hari",
  "SYAM Member Custom 28 Hari",
  "SYAM Member Custom 29 Hari",
  "SYAM Member Custom 30 Hari",
  "VORCELIGHT Member 30 Hari",
  "VORCELIGHT FULL UP PERMANEN",
  "Nokos Whatsapp Indonesia",
  "Suntik Pengikut Saluran WhatsApp"
];

class Tx {
  final String id, type, note, method, status, product;
  final int amount, qty;
  final DateTime date;
  Tx({required this.id, required this.type, required this.note, required this.method, required this.status, required this.product, required this.amount, required this.qty, required this.date});
  Map<String,dynamic> toJson() => {'id':id,'type':type,'note':note,'method':method,'status':status,'product':product,'amount':amount,'qty':qty,'date':date.toIso8601String()};
  factory Tx.fromJson(Map<String,dynamic> j) => Tx(id:j['id'],type:j['type'],note:j['note']??'',method:j['method']??'-',status:j['status']??'Lunas',product:j['product']??'',amount:j['amount'],qty:j['qty']??1,date:DateTime.parse(j['date']));
}

class StoreProduct {
  final String id, name;
  final int price;
  const StoreProduct({required this.id, required this.name, required this.price});
  Map<String,dynamic> toJson()=>{'id':id,'name':name,'price':price};
  factory StoreProduct.fromJson(Map<String,dynamic> j)=>StoreProduct(
    id:j['id'].toString(),name:j['name'].toString(),price:(j['price'] as num).toInt());
}

class HomePage extends StatefulWidget {
  final String username;
  const HomePage({super.key, required this.username});
  @override State<HomePage> createState() => _HomePageState();
}
class _HomePageState extends State<HomePage> {
  int tab = 0;
  List<Tx> items = [];
  List<StoreProduct> customProducts = [];
  bool loading = true;
  String salesPeriodMode = 'Bulan & Tahun';
  int selectedSalesMonth = DateTime.now().month;
  int selectedSalesYear = DateTime.now().year;
  @override void initState() { super.initState(); load(); }
  Future<void> load() async {
    final prefs = await SharedPreferences.getInstance();
    final localKey = 'wr_transactions_${widget.username}';
    final deletedKey = 'wr_deleted_transactions_${widget.username}';
    final raw = prefs.getString(localKey);
    final productRaw = prefs.getString('wr_products_${widget.username}');
    if (productRaw != null) {
      try { customProducts = (jsonDecode(productRaw) as List)
        .map((e)=>StoreProduct.fromJson(Map<String,dynamic>.from(e))).toList(); } catch (_) {}
    }
    List<Tx> localItems = [];
    if (raw != null) {
      try {
        localItems = (jsonDecode(raw) as List)
            .map((e) => Tx.fromJson(Map<String,dynamic>.from(e))).toList();
      } catch (_) {}
    }

    var fallbackItems = localItems;
    try {
      final userId = supabase.auth.currentUser?.id;
      if (userId == null) {
        throw const AuthException('Sesi akun berakhir. Silakan masuk kembali.');
      }

      final rows = await supabase.from('transactions').select()
          .eq('user_id', userId).order('transaction_date', ascending: false);
      final remoteItems = rows.map<Tx>((row) => Tx(
        id: row['id'].toString(),
        type: row['type'],
        note: row['note'] ?? '',
        method: row['method'] ?? '-',
        status: row['status'] ?? 'Lunas',
        product: row['product'] ?? '',
        amount: (row['amount'] as num).toInt(),
        qty: (row['qty'] as num?)?.toInt() ?? 1,
        date: DateTime.parse(row['transaction_date']).toLocal(),
      )).toList();

      try {
        final productRows = await supabase.from('user_products').select()
          .eq('user_id', userId).order('name');
        if (productRows.isEmpty && customProducts.isNotEmpty) {
          // Pertahankan produk lokal yang dibuat sebelum tabel cloud tersedia.
          await supabase.from('user_products').upsert(
            customProducts.map((p)=>{'id':p.id,'user_id':userId,'name':p.name,'price':p.price}).toList(),
            onConflict:'id');
        } else {
          customProducts = productRows.map<StoreProduct>((row)=>StoreProduct(
            id:row['id'].toString(),name:row['name'].toString(),
            price:(row['price'] as num).toInt())).toList();
        }
        await prefs.setString('wr_products_${widget.username}',
          jsonEncode(customProducts.map((e)=>e.toJson()).toList()));
      } catch (_) {}

      // Gabungkan data cloud dan lokal. Data lokal yang belum terunggah
      // tidak akan hilang hanya karena cloud sudah berisi transaksi lain.
      final deletedIds = (prefs.getStringList(deletedKey) ?? []).toSet();
      final merged = <String, Tx>{};
      for (final tx in remoteItems) {
        if (!deletedIds.contains(tx.id)) merged[tx.id] = tx;
      }
      for (final tx in localItems) {
        if (!deletedIds.contains(tx.id)) merged[tx.id] = tx;
      }

      items = merged.values.toList()
        ..sort((a, b) => b.date.compareTo(a.date));
      fallbackItems = items;

      // Simpan gabungan secara lokal terlebih dahulu, lalu kirim ke cloud.
      await prefs.setString(
        localKey,
        jsonEncode(items.map((e) => e.toJson()).toList()),
      );
      await syncAllToCloud(userId);
    } catch (e) {
      items = fallbackItems;
      if (mounted) {
        final message = e is AuthException
            ? e.message
            : 'Sinkronisasi gagal. Data lokal tetap aman; coba lagi saat internet stabil.';
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(message)));
      }
    }

    if (mounted) setState(() => loading = false);
  }

  Map<String, dynamic> txToCloud(Tx tx, String userId) => {
    'id': tx.id,
    'user_id': userId,
    'type': tx.type,
    'note': tx.note,
    'method': tx.method,
    'status': tx.status,
    'product': tx.product,
    'amount': tx.amount,
    'qty': tx.qty,
    'transaction_date': tx.date.toUtc().toIso8601String(),
  };

  Future<void> syncAllToCloud(String userId) async {
    final prefs = await SharedPreferences.getInstance();
    final deletedKey = 'wr_deleted_transactions_${widget.username}';
    final deletedIds = prefs.getStringList(deletedKey) ?? [];

    // Hapus transaksi yang memang dihapus pengguna sebelum mengunggah sisanya.
    if (deletedIds.isNotEmpty) {
      await supabase.from('transactions')
          .delete()
          .eq('user_id', userId)
          .inFilter('id', deletedIds);
    }

    if (items.isNotEmpty) {
      await supabase.from('transactions').upsert(
        items.map((tx) => txToCloud(tx, userId)).toList(),
        onConflict: 'id',
      );
    }

    // Hapus antrean penghapusan hanya setelah operasi cloud berhasil.
    if (deletedIds.isNotEmpty) {
      await prefs.remove(deletedKey);
    }
  }

  Future<void> saveProducts() async {
    final prefs=await SharedPreferences.getInstance();
    await prefs.setString('wr_products_${widget.username}',
      jsonEncode(customProducts.map((e)=>e.toJson()).toList()));
    try {
      final userId=supabase.auth.currentUser?.id;
      if(userId!=null && customProducts.isNotEmpty) {
        await supabase.from('user_products').upsert(
          customProducts.map((p)=>{'id':p.id,'user_id':userId,'name':p.name,'price':p.price}).toList(),
          onConflict:'id');
      }
    } catch (_) {
      if(mounted) ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
        content:Text('Produk tersimpan di HP, tetapi sinkronisasi online gagal.')));
    }
    if(mounted)setState((){});
  }

  Future<void> editProduct({StoreProduct? existing}) async {
    final nameCtrl=TextEditingController(text:existing?.name??'');
    final priceCtrl=TextEditingController(text:existing?.price.toString()??'');
    final result=await showDialog<StoreProduct>(context:context,builder:(c)=>AlertDialog(
      title:Text(existing==null?'Tambah Produk':'Edit Produk'),
      content:Column(mainAxisSize:MainAxisSize.min,children:[
        TextField(controller:nameCtrl,textCapitalization:TextCapitalization.words,
          decoration:const InputDecoration(labelText:'Nama produk')),
        const SizedBox(height:12),
        TextField(controller:priceCtrl,keyboardType:TextInputType.number,
          decoration:const InputDecoration(labelText:'Harga jual (Rp)')),
      ]),
      actions:[
        TextButton(onPressed:()=>Navigator.pop(c),child:const Text('Batal')),
        FilledButton(onPressed:(){
          final name=nameCtrl.text.trim();
          final price=int.tryParse(priceCtrl.text.replaceAll(RegExp(r'[^0-9]'),''));
          if(name.isEmpty||price==null||price<=0){
            ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content:Text('Isi nama dan harga yang valid.')));
            return;
          }
          Navigator.pop(c,StoreProduct(id:existing?.id??DateTime.now().microsecondsSinceEpoch.toString(),name:name,price:price));
        },child:const Text('Simpan')),
      ]));
    nameCtrl.dispose();priceCtrl.dispose();
    if(result==null)return;
    if(customProducts.any((p)=>p.name.toLowerCase()==result.name.toLowerCase()&&p.id!=result.id)){
      if(mounted)ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content:Text('Nama produk sudah digunakan.')));
      return;
    }
    setState((){
      final i=customProducts.indexWhere((p)=>p.id==result.id);
      if(i<0)customProducts.add(result);else customProducts[i]=result;
      customProducts.sort((a,b)=>a.name.toLowerCase().compareTo(b.name.toLowerCase()));
    });
    await saveProducts();
  }

  Future<void> removeProduct(StoreProduct product) async {
    final ok=await showDialog<bool>(context:context,builder:(c)=>AlertDialog(
      title:const Text('Hapus produk?'),content:Text('Hapus "${product.name}" dari daftar produk?'),
      actions:[TextButton(onPressed:()=>Navigator.pop(c,false),child:const Text('Batal')),
        FilledButton(onPressed:()=>Navigator.pop(c,true),child:const Text('Hapus'))]));
    if(ok!=true)return;
    setState(()=>customProducts.removeWhere((p)=>p.id==product.id));
    await saveProducts();
    try{await supabase.from('user_products').delete().eq('id',product.id);}catch(_){}
  }

  Future<void> save() async {
    final prefs = await SharedPreferences.getInstance();
    final encoded = jsonEncode(items.map((e) => e.toJson()).toList());
    await prefs.setString('wr_transactions_${widget.username}', encoded);
    try {
      final userId = supabase.auth.currentUser?.id;
      if (userId != null) await syncAllToCloud(userId);
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text('Data tersimpan di HP, tetapi sinkronisasi online gagal. Coba lagi saat internet stabil.'),
        ));
      }
    }
    if (mounted) setState(() {});
  }
  int get income => items.where((e) => e.type != 'expense' && e.status == 'Lunas').fold(0,(s,e)=>s+e.amount);
  int get expenses => items.where((e) => e.type == 'expense' && e.status == 'Lunas').fold(0,(s,e)=>s+e.amount);
  int get balance => income - expenses;
  int get salesCount => items.where((e)=>e.type=='sale').fold(0,(s,e)=>s+e.qty);
  Future<void> addTx(String type, int amount, String note, String method, String status, String product, int qty, DateTime date) async {
    items.insert(0, Tx(id:DateTime.now().microsecondsSinceEpoch.toString(),type:type,amount:amount,note:note,method:method,status:status,product:product,qty:qty,date:date));
    await save();
  }
  Future<void> deleteTx(Tx tx) async {
    final prefs = await SharedPreferences.getInstance();
    final deletedKey = 'wr_deleted_transactions_${widget.username}';
    final deletedIds = prefs.getStringList(deletedKey) ?? [];
    if (!deletedIds.contains(tx.id)) {
      deletedIds.add(tx.id);
      await prefs.setStringList(deletedKey, deletedIds);
    }
    setState(() => items.removeWhere((e) => e.id == tx.id));
    await save();
  }

  Future<void> reset() async {
    final ok = await showDialog<bool>(context: context,builder: (c)=>AlertDialog(title: const Text('Reset seluruh data?'),content: const Text('Semua riwayat transaksi di perangkat ini akan dihapus. Tindakan ini tidak dapat dibatalkan.'),actions:[TextButton(onPressed:()=>Navigator.pop(c,false),child:const Text('Batal')),FilledButton(onPressed:()=>Navigator.pop(c,true),style:FilledButton.styleFrom(backgroundColor:red),child:const Text('Hapus semua'))]));
    if (ok == true) {
      items.clear();
      await save();
      try {
        final userId = supabase.auth.currentUser?.id;
        if (userId != null) await supabase.from('transactions').delete().eq('user_id', userId);
      } catch (_) {}
    }
  }
  Future<void> logout() async {
    await supabase.auth.signOut();
    if (!mounted) return;
    Navigator.pushAndRemoveUntil(
      context,
      MaterialPageRoute(builder: (_) => const LoginPage()),
      (_) => false,
    );
  }

  @override Widget build(BuildContext context) {
    final pages = [
      dashboard(), history(),
      products(),
      reports(),
    ];
    return Scaffold(
      appBar: AppBar(title: Row(children:[Container(padding:const EdgeInsets.all(7),decoration:BoxDecoration(color:yellow,borderRadius:BorderRadius.circular(10)),child:const Icon(Icons.storefront,color:ink)),const SizedBox(width:10),const Text('Toko Raka',style:TextStyle(fontWeight:FontWeight.w900))]), actions:[IconButton(onPressed:()=>setState(()=>tab=3),icon:const Icon(Icons.bar_chart)),IconButton(tooltip:'Keluar akun',onPressed:logout,icon:const Icon(Icons.logout))]),
      body: loading ? const Center(child:CircularProgressIndicator()) : IndexedStack(index:tab,children:pages),
      floatingActionButton: tab==0 || tab==1 || tab==2 ? FloatingActionButton.extended(onPressed:openAdd,backgroundColor:brand,foregroundColor:Colors.white,icon:const Icon(Icons.add),label:const Text('Tambah transaksi',style:TextStyle(fontWeight:FontWeight.bold))) : null,
      bottomNavigationBar: NavigationBar(selectedIndex:tab,onDestinationSelected:(v)=>setState(()=>tab=v), destinations:const [
        NavigationDestination(icon:Icon(Icons.home_outlined),selectedIcon:Icon(Icons.home),label:'Beranda'),
        NavigationDestination(icon:Icon(Icons.receipt_long_outlined),selectedIcon:Icon(Icons.receipt_long),label:'Riwayat'),
        NavigationDestination(icon:Icon(Icons.inventory_2_outlined),selectedIcon:Icon(Icons.inventory_2),label:'Produk'),
        NavigationDestination(icon:Icon(Icons.analytics_outlined),selectedIcon:Icon(Icons.analytics),label:'Laporan'),
      ]),
    );
  }
  Widget dashboard() {
    final today = DateTime.now();
    final todays = items.where((e)=>e.date.year==today.year&&e.date.month==today.month&&e.date.day==today.day).toList();
    final todayIn = todays.where((e)=>e.type!='expense'&&e.status=='Lunas').fold(0,(s,e)=>s+e.amount);
    final todayOut = todays.where((e)=>e.type=='expense'&&e.status=='Lunas').fold(0,(s,e)=>s+e.amount);
    return ListView(padding:const EdgeInsets.fromLTRB(16,8,16,90),children:[
      Container(padding:const EdgeInsets.all(24),decoration:BoxDecoration(gradient:const LinearGradient(begin:Alignment.topLeft,end:Alignment.bottomRight,colors:[brand,Color(0xFF173E9C)]),borderRadius:BorderRadius.circular(24),boxShadow:const [BoxShadow(color:Color(0x222563EB),blurRadius:22,offset:Offset(0,10))]),child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[const Text('TOTAL SALDO',style:TextStyle(color:Color(0xFFDCE7FF),fontWeight:FontWeight.w800,letterSpacing:1)),const SizedBox(height:8),Text(money.format(balance),style:const TextStyle(color:Colors.white,fontSize:32,fontWeight:FontWeight.w900)),const SizedBox(height:6),const Text('Berdasarkan transaksi berstatus Lunas',style:TextStyle(color:Color(0xFFDCE7FF))) ])),
      const SizedBox(height:16),
      Row(children:[Expanded(child:statCard('Pendapatan',money.format(income),green,Icons.trending_up)),const SizedBox(width:10),Expanded(child:statCard('Pengeluaran',money.format(expenses),red,Icons.trending_down))]),
      const SizedBox(height:10),
      Row(children:[Expanded(child:statCard('Produk terjual','$salesCount item',Colors.deepPurple,Icons.inventory_2)),const SizedBox(width:10),Expanded(child:statCard('Transaksi','${items.length}',Colors.blue,Icons.receipt_long))]),
      const SizedBox(height:22),
      const Text('Ringkasan Hari Ini',style:TextStyle(fontSize:19,fontWeight:FontWeight.w900)),
      const SizedBox(height:10),
      Row(children:[Expanded(child:smallSummary('Pemasukan',todayIn,green)),const SizedBox(width:10),Expanded(child:smallSummary('Pengeluaran',todayOut,red))]),
      const SizedBox(height:22),
      const Text('Menu Utama',style:TextStyle(fontSize:19,fontWeight:FontWeight.w900)),
      const SizedBox(height:10),
      GridView.count(shrinkWrap:true,physics:const NeverScrollableScrollPhysics(),crossAxisCount:2,childAspectRatio:2.3,crossAxisSpacing:10,mainAxisSpacing:10,children:[
        menuButton('Tambah Pendapatan',Icons.add_circle,green,()=>openAdd(initial:'income')),
        menuButton('Tambah Pengeluaran',Icons.remove_circle,red,()=>openAdd(initial:'expense')),
        menuButton('Produk Terjual',Icons.shopping_bag,Colors.deepPurple,()=>openAdd(initial:'sale')),
        menuButton('Reset Data',Icons.restart_alt,Colors.blue,reset),
      ]),
      const SizedBox(height:20),
      Row(mainAxisAlignment:MainAxisAlignment.spaceBetween,children:[const Text('Transaksi Terbaru',style:TextStyle(fontSize:19,fontWeight:FontWeight.w900)),TextButton(onPressed:()=>setState(()=>tab=1),child:const Text('Lihat semua'))]),
      if(items.isEmpty) emptyState('Belum ada transaksi') else ...items.take(4).map(txTile),
    ]);
  }
  Widget statCard(String title,String value,Color color,IconData icon)=>Container(padding:const EdgeInsets.all(14),decoration:BoxDecoration(color:Colors.white,borderRadius:BorderRadius.circular(18)),child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[Icon(icon,color:color),const SizedBox(height:8),Text(title,style:const TextStyle(color:Colors.black54)),Text(value,style:const TextStyle(fontWeight:FontWeight.w900,fontSize:16),maxLines:1,overflow:TextOverflow.ellipsis)]));
  Widget smallSummary(String title,int amount,Color color)=>Container(padding:const EdgeInsets.all(15),decoration:BoxDecoration(color:Colors.white,borderRadius:BorderRadius.circular(16)),child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[Text(title,style:const TextStyle(color:Colors.black54)),const SizedBox(height:6),Text(money.format(amount),style:TextStyle(color:color,fontWeight:FontWeight.w900))]));
  Widget menuButton(String title,IconData icon,Color color,VoidCallback onTap)=>Material(color:Colors.white,borderRadius:BorderRadius.circular(16),child:InkWell(borderRadius:BorderRadius.circular(16),onTap:onTap,child:Padding(padding:const EdgeInsets.all(12),child:Row(children:[Icon(icon,color:color),const SizedBox(width:8),Expanded(child:Text(title,style:const TextStyle(fontWeight:FontWeight.bold),maxLines:2))]))));
  Widget history()=>HistoryView(items:items,onDelete:deleteTx,onAdd:openAdd);
  Widget products() {
    final years = <int>{DateTime.now().year, ...items.where((e)=>e.type=='sale').map((e)=>e.date.year)}.toList()..sort((a,b)=>b.compareTo(a));
    final sales = items.where((e) => e.type == 'sale' && e.date.year == selectedSalesYear && (salesPeriodMode == 'Tahun saja' || e.date.month == selectedSalesMonth)).toList();
    final totals = <String, List<int>>{};
    for (final sale in sales) { final key = sale.product.isEmpty ? 'Produk tanpa nama' : sale.product; final row = totals.putIfAbsent(key, () => [0, 0]); row[0] += sale.qty; row[1] += sale.amount; }
    return ListView(padding:const EdgeInsets.fromLTRB(16,8,16,90),children:[
      const Text('Catatan Penjualan Produk',style:TextStyle(fontSize:20,fontWeight:FontWeight.w900)),
      const SizedBox(height:12),
      FilledButton.icon(onPressed:()=>editProduct(),icon:const Icon(Icons.add),label:const Text('Tambah Produk')),
      if(customProducts.isNotEmpty) ...[
        const SizedBox(height:8),
        const Text('Produk Saya',style:TextStyle(fontSize:16,fontWeight:FontWeight.w900)),
        ...customProducts.map((p)=>Card(color:Colors.white,child:ListTile(
          leading:const CircleAvatar(child:Icon(Icons.inventory_2_outlined)),
          title:Text(p.name,style:const TextStyle(fontWeight:FontWeight.bold)),
          subtitle:Text(money.format(p.price)),
          trailing:PopupMenuButton<String>(onSelected:(v){if(v=='edit')editProduct(existing:p);if(v=='delete')removeProduct(p);},
            itemBuilder:(_)=>const [PopupMenuItem(value:'edit',child:Text('Edit')),PopupMenuItem(value:'delete',child:Text('Hapus'))])))),
      ],
      const SizedBox(height:6),
      const Text('Lihat penjualan per bulan dan tahun, atau satu tahun penuh.',style:TextStyle(color:Colors.black54)),
      const SizedBox(height:14),
      DropdownButtonFormField<String>(value:salesPeriodMode,decoration:const InputDecoration(labelText:'Periode laporan'),items:const [DropdownMenuItem(value:'Bulan & Tahun',child:Text('Bulan dan Tahun')),DropdownMenuItem(value:'Tahun saja',child:Text('Tahun saja'))],onChanged:(v){if(v!=null)setState(()=>salesPeriodMode=v);}),
      const SizedBox(height:10),
      if(salesPeriodMode=='Bulan & Tahun') DropdownButtonFormField<int>(value:selectedSalesMonth,decoration:const InputDecoration(labelText:'Pilih bulan'),items:List.generate(12,(i)=>DropdownMenuItem(value:i+1,child:Text(DateFormat('MMMM','id_ID').format(DateTime(2020,i+1))))),onChanged:(v){if(v!=null)setState(()=>selectedSalesMonth=v);}),
      if(salesPeriodMode=='Bulan & Tahun') const SizedBox(height:10),
      DropdownButtonFormField<int>(value:years.contains(selectedSalesYear)?selectedSalesYear:years.first,decoration:const InputDecoration(labelText:'Pilih tahun'),items:years.map((y)=>DropdownMenuItem(value:y,child:Text('$y'))).toList(),onChanged:(v){if(v!=null)setState(()=>selectedSalesYear=v);}),
      const SizedBox(height:16),
      Text('Total ${sales.fold<int>(0,(sum,e)=>sum+e.qty)} item • ${money.format(sales.fold<int>(0,(sum,e)=>sum+e.amount))}',style:const TextStyle(fontWeight:FontWeight.w900,fontSize:16)),
      const SizedBox(height:12),
      if(sales.isEmpty) emptyState('Belum ada penjualan pada periode ini') else ...[
        Text('Ringkasan ${salesPeriodMode=='Tahun saja'?'Tahun $selectedSalesYear':'${DateFormat('MMMM','id_ID').format(DateTime(2020,selectedSalesMonth))} $selectedSalesYear'}',style:const TextStyle(fontWeight:FontWeight.w900,fontSize:17)),
        const SizedBox(height:8),
        ...totals.entries.map((entry)=>Card(color:Colors.white,child:ListTile(leading:const CircleAvatar(child:Icon(Icons.shopping_bag_outlined)),title:Text(entry.key,style:const TextStyle(fontWeight:FontWeight.bold)),subtitle:Text('${entry.value[0]} item terjual'),trailing:Text(money.format(entry.value[1]),style:const TextStyle(fontWeight:FontWeight.w900))))),
        const SizedBox(height:16),const Text('Rincian transaksi',style:TextStyle(fontSize:17,fontWeight:FontWeight.w900)),const SizedBox(height:8),...sales.map(txTile),
      ],
    ]);
  }
  Widget reports() {
    final now=DateTime.now();
    final months=items.where((e)=>e.date.year==now.year&&e.date.month==now.month).toList();
    final mi=months.where((e)=>e.type!='expense'&&e.status=='Lunas').fold(0,(s,e)=>s+e.amount);
    final mo=months.where((e)=>e.type=='expense'&&e.status=='Lunas').fold(0,(s,e)=>s+e.amount);
    final pending=items.where((e)=>e.status!='Lunas').fold(0,(s,e)=>s+e.amount);
    return ListView(padding:const EdgeInsets.all(16),children:[
      Text('Laporan ${DateFormat('MMMM yyyy','id_ID').format(now)}',style:const TextStyle(fontSize:20,fontWeight:FontWeight.w900)),
      const SizedBox(height:14),
      statCard('Total pemasukan bulan ini',money.format(mi),green,Icons.trending_up),
      const SizedBox(height:10),statCard('Total pengeluaran bulan ini',money.format(mo),red,Icons.trending_down),
      const SizedBox(height:10),statCard('Selisih bulan ini',money.format(mi-mo),Colors.blue,Icons.account_balance_wallet),
      const SizedBox(height:10),statCard('Transaksi belum lunas',money.format(pending),Colors.orange,Icons.pending_actions),
      const SizedBox(height:22),
      const Text('Ringkasan tahunan',style:TextStyle(fontWeight:FontWeight.w900,fontSize:18)),
      const SizedBox(height:10),
      ...List.generate(12,(i){final m=items.where((e)=>e.date.year==now.year&&e.date.month==i+1);final a=m.where((e)=>e.type!='expense'&&e.status=='Lunas').fold(0,(s,e)=>s+e.amount);final b=m.where((e)=>e.type=='expense'&&e.status=='Lunas').fold(0,(s,e)=>s+e.amount);return ListTile(contentPadding:const EdgeInsets.symmetric(horizontal:12),tileColor:Colors.white,title:Text(DateFormat('MMMM','id_ID').format(DateTime(now.year,i+1))),subtitle:Text('Masuk ${money.format(a)} • Keluar ${money.format(b)}'),trailing:Text(money.format(a-b),style:const TextStyle(fontWeight:FontWeight.bold)));}),
      const SizedBox(height:18),
      const Text('Pengaturan',style:TextStyle(fontSize:18,fontWeight:FontWeight.w900)),
      ListTile(tileColor:Colors.white,leading:const Icon(Icons.delete_forever,color:red),title:const Text('Reset seluruh data'),onTap:reset),
      ListTile(tileColor:Colors.white,leading:const Icon(Icons.info_outline),title:const Text('Tentang Toko Raka'),subtitle:const Text('Versi 1.1.0 • Data lokal di perangkat')),
    ]);
  }
  Widget txTile(Tx e) {
    final isOut=e.type=='expense';
    final color=isOut?red:(e.type=='sale'?Colors.deepPurple:green);
    final label=isOut?'Pengeluaran':(e.type=='sale'?'Penjualan':'Pendapatan');
    return Card(color:Colors.white,child:ListTile(leading:CircleAvatar(backgroundColor:color.withOpacity(.12),child:Icon(isOut?Icons.south:(e.type=='sale'?Icons.shopping_bag:Icons.north),color:color)),title:Text(e.note.isEmpty?label:e.note,style:const TextStyle(fontWeight:FontWeight.bold)),subtitle:Text('${dates.format(e.date)} • ${e.method} • ${e.status}${e.type=='sale'?' • ${e.product} x${e.qty}':''}'),trailing:PopupMenuButton<String>(onSelected:(v){if(v=='delete')deleteTx(e);},itemBuilder:(_)=>const [PopupMenuItem(value:'delete',child:Text('Hapus'))],child:Column(mainAxisAlignment:MainAxisAlignment.center,crossAxisAlignment:CrossAxisAlignment.end,children:[Text('${isOut?'-':'+'}${money.format(e.amount)}',style:TextStyle(color:color,fontWeight:FontWeight.w900)),Text(e.status,style:const TextStyle(fontSize:11,color:Colors.black54))]))));
  }
  Widget emptyState(String text)=>Center(child:Padding(padding:const EdgeInsets.all(30),child:Column(mainAxisSize:MainAxisSize.min,children:[const Icon(Icons.inbox_outlined,size:54,color:Colors.black26),const SizedBox(height:10),Text(text,style:const TextStyle(color:Colors.black54))])));
  Future<void> openAdd({String? initial}) async {
    final result=await Navigator.push<TxDraft>(context,MaterialPageRoute(builder:(_)=>AddTransactionPage(initial:initial,customProducts:customProducts)));
    if(result!=null) await addTx(result.type,result.amount,result.note,result.method,result.status,result.product,result.qty,result.date);
  }
}

class TxDraft {
  final String type,note,method,status,product;
  final int amount,qty;
  final DateTime date;
  TxDraft(this.type,this.amount,this.note,this.method,this.status,this.product,this.qty,this.date);
}
class AddTransactionPage extends StatefulWidget {
  final String? initial;
  final List<StoreProduct> customProducts;
  const AddTransactionPage({super.key,this.initial,this.customProducts=const []});
  @override State<AddTransactionPage> createState()=>_AddTransactionPageState();
}
class _AddTransactionPageState extends State<AddTransactionPage> {
  final amount=TextEditingController(), note=TextEditingController(), product=TextEditingController();
  String type='income',method='DANA',status='Lunas';
  int qty=1;
  DateTime date=DateTime.now();
  @override void initState(){super.initState();type=widget.initial??'income';}
  @override void dispose(){amount.dispose();note.dispose();product.dispose();super.dispose();}
  String get title=>type=='expense'?'Tambah Pengeluaran':(type=='sale'?'Produk Terjual':'Tambah Pendapatan');
  @override Widget build(BuildContext context)=>Scaffold(appBar:AppBar(title:Text(title,style:const TextStyle(fontWeight:FontWeight.w900))),body:ListView(padding:const EdgeInsets.all(16),children:[
    const Text('Jenis Transaksi',style:TextStyle(fontWeight:FontWeight.bold)),
    const SizedBox(height:8),
    SegmentedButton<String>(segments:const [ButtonSegment(value:'income',label:Text('Masuk'),icon:Icon(Icons.add)),ButtonSegment(value:'expense',label:Text('Keluar'),icon:Icon(Icons.remove)),ButtonSegment(value:'sale',label:Text('Produk'),icon:Icon(Icons.shopping_bag))],selected:{type},onSelectionChanged:(s)=>setState(()=>type=s.first)),
    const SizedBox(height:18),
    TextField(controller:amount,keyboardType:TextInputType.number,decoration:const InputDecoration(labelText:'Nominal (Rp)',prefixIcon:Icon(Icons.payments))),
    if(type=='sale') ...[
      const SizedBox(height:12),
      Autocomplete<String>(
        textEditingController:product,
        optionsBuilder:(value){
          final q=value.text.trim().toLowerCase();
          if(q.isEmpty)return const Iterable<String>.empty();

          // Semua kata/fragmen yang diketik harus ditemukan di nama produk.
          // Contoh: "fire 50" cocok dengan "Free Fire 50 Diamond".
          final terms=q.split(RegExp(r'\s+')).where((term)=>term.isNotEmpty).toList();
          final availableProducts=[...websiteProducts,...widget.customProducts.map((p)=>p.name)].toSet().toList();
          final matches=availableProducts.where((name){
            final lower=name.toLowerCase();
            return terms.every((term)=>lower.contains(term));
          }).toList();

          // Prioritaskan nama yang diawali seluruh query, lalu yang diawali
          // salah satu kata pencarian, kemudian kecocokan di bagian tengah.
          matches.sort((a,b){
            final al=a.toLowerCase(), bl=b.toLowerCase();
            int score(String name){
              if(name.startsWith(q))return 0;
              if(terms.any((term)=>name.startsWith(term)))return 1;
              if(name.contains(q))return 2;
              return 3;
            }
            return score(al).compareTo(score(bl));
          });

          // Tampilkan hingga 30 rekomendasi agar pilihan lebih banyak.
          return matches.take(30).toList();
        },
        onSelected:(value){
          final matches=widget.customProducts.where((p)=>p.name==value);
          final price=matches.isNotEmpty?matches.first.price:websiteProductPrices[value];
          if(price!=null)amount.text=price.toString();
        },
        fieldViewBuilder:(context,controller,focusNode,onSubmitted)=>TextField(controller:controller,focusNode:focusNode,decoration:const InputDecoration(labelText:'Cari dan pilih produk website',hintText:'Contoh: Free Fire, SYAM, VORCELIGHT',prefixIcon:Icon(Icons.search))),
        optionsViewBuilder:(context,onSelected,options)=>Align(alignment:Alignment.topLeft,child:Material(elevation:5,borderRadius:BorderRadius.circular(12),child:ConstrainedBox(constraints:const BoxConstraints(maxHeight:280),child:ListView.builder(padding:EdgeInsets.zero,shrinkWrap:true,itemCount:options.length,itemBuilder:(context,index){final option=options.elementAt(index);return ListTile(dense:true,title:Text(option),trailing:const Icon(Icons.north_west,size:16),onTap:()=>onSelected(option));})))),
      ),
      const SizedBox(height:12),Row(children:[const Text('Jumlah item'),const Spacer(),IconButton(onPressed:()=>setState(()=>qty=qty>1?qty-1:1),icon:const Icon(Icons.remove_circle_outline)),Text('$qty',style:const TextStyle(fontWeight:FontWeight.bold)),IconButton(onPressed:()=>setState(()=>qty++),icon:const Icon(Icons.add_circle_outline))]),
    ],
    const SizedBox(height:12),TextField(controller:note,decoration:const InputDecoration(labelText:'Keterangan (opsional)',prefixIcon:Icon(Icons.notes))),
    const SizedBox(height:18),const Text('Metode pembayaran',style:TextStyle(fontWeight:FontWeight.bold)),
    const SizedBox(height:8),Wrap(spacing:8,children:['DANA','QRIS','GoPay','Tunai','Transfer','Lainnya'].map((m)=>ChoiceChip(label:Text(m),selected:method==m,onSelected:(_)=>setState(()=>method=m))).toList()),
    const SizedBox(height:18),const Text('Status transaksi',style:TextStyle(fontWeight:FontWeight.bold)),
    const SizedBox(height:8),Wrap(spacing:8,children:['Lunas','DP','Proses'].map((s)=>ChoiceChip(label:Text(s),selected:status==s,onSelected:(_)=>setState(()=>status=s))).toList()),
    const SizedBox(height:18),ListTile(contentPadding:EdgeInsets.zero,leading:const Icon(Icons.calendar_month),title:const Text('Tanggal transaksi'),subtitle:Text(dates.format(date)),trailing:const Icon(Icons.edit_calendar),onTap:()async{final d=await showDatePicker(context:context,initialDate:date,firstDate:DateTime(2020),lastDate:DateTime(2100));if(d!=null)setState(()=>date=d);}),
    const SizedBox(height:22),FilledButton(onPressed:save,style:FilledButton.styleFrom(backgroundColor:brand,foregroundColor:Colors.white,padding:const EdgeInsets.all(16)),child:const Text('SIMPAN DATA',style:TextStyle(fontWeight:FontWeight.w900))),
  ]));
  void save(){
    final n=int.tryParse(amount.text.replaceAll(RegExp(r'[^0-9]'),''))??0;
    if(n<=0){ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content:Text('Masukkan nominal yang valid.')));return;}
    if(type=='sale'&&product.text.trim().isEmpty){ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content:Text('Nama produk harus diisi.')));return;}
    Navigator.pop(context,TxDraft(type,n,note.text.trim(),method,status,product.text.trim(),qty,date));
  }
}

class HistoryView extends StatefulWidget {
  final List<Tx> items;
  final Future<void> Function(Tx) onDelete;
  final Future<void> Function({String? initial}) onAdd;
  const HistoryView({super.key,required this.items,required this.onDelete,required this.onAdd});
  @override State<HistoryView> createState()=>_HistoryViewState();
}
class _HistoryViewState extends State<HistoryView> {
  String filter = 'Semua';

  @override
  Widget build(BuildContext context) {
    final filtered = widget.items.where((e) {
      if (filter == 'Semua') return true;
      if (filter == 'Pendapatan') return e.type == 'income';
      if (filter == 'Pengeluaran') return e.type == 'expense';
      if (filter == 'Produk') return e.type == 'sale';
      return false;
    }).toList();

    return Column(
      children: [
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.all(12),
          child: Row(
            children: ['Semua', 'Pendapatan', 'Pengeluaran', 'Produk']
                .map((f) => Padding(
                      padding: const EdgeInsets.only(right: 8),
                      child: ChoiceChip(
                        label: Text(f),
                        selected: filter == f,
                        onSelected: (_) => setState(() => filter = f),
                      ),
                    ))
                .toList(),
          ),
        ),
        Expanded(
          child: filtered.isEmpty
              ? const Center(child: Text('Belum ada riwayat transaksi'))
              : ListView.builder(
                  padding: const EdgeInsets.fromLTRB(12, 0, 12, 90),
                  itemCount: filtered.length,
                  itemBuilder: (context, index) {
                    final e = filtered[index];
                    final isExpense = e.type == 'expense';
                    final color = isExpense
                        ? red
                        : (e.type == 'sale' ? Colors.deepPurple : green);
                    final label = e.type == 'expense'
                        ? 'Pengeluaran'
                        : (e.type == 'sale' ? 'Penjualan' : 'Pendapatan');

                    return Card(
                      color: Colors.white,
                      child: ListTile(
                        leading: Icon(
                          isExpense
                              ? Icons.south
                              : (e.type == 'sale'
                                  ? Icons.shopping_bag
                                  : Icons.north),
                          color: color,
                        ),
                        title: Text(
                          e.note.isEmpty ? label : e.note,
                          style: const TextStyle(fontWeight: FontWeight.bold),
                        ),
                        subtitle: Text(
                          '${dates.format(e.date)} • ${e.status} • ${e.method}',
                        ),
                        trailing: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          crossAxisAlignment: CrossAxisAlignment.end,
                          children: [
                            Text(
                              money.format(e.amount),
                              style: const TextStyle(
                                fontWeight: FontWeight.w900,
                              ),
                            ),
                            IconButton(
                              icon: const Icon(
                                Icons.delete_outline,
                                color: red,
                                size: 19,
                              ),
                              padding: EdgeInsets.zero,
                              constraints: const BoxConstraints(),
                              onPressed: () => widget.onDelete(e),
                            ),
                          ],
                        ),
                      ),
                    );
                  },
                ),
        ),
      ],
    );
  }
}
