import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

const blue = Color(0xFF0866E8);
const navy = Color(0xFF092B70);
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
      scaffoldBackgroundColor: const Color(0xFFF3F7FF),
      appBarTheme: const AppBarTheme(
        backgroundColor: Colors.white,
        foregroundColor: navy,
        elevation: 0,
        centerTitle: false,
      ),
    ),
    home: const CatatNokosHome(),
  );
}

class CatatNokosHome extends StatelessWidget {
  const CatatNokosHome({super.key});

  Future<void> openCatatan() async {
    final uri = Uri.parse(site);
    await launchUrl(uri, mode: LaunchMode.platformDefault);
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: const Row(children: [
        Icon(Icons.checklist_rounded, color: blue, size: 27),
        SizedBox(width: 10),
        Text('Catat Nokos', style: TextStyle(fontWeight: FontWeight.w900)),
      ]),
    ),
    body: Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 520),
        child: ListView(
          padding: const EdgeInsets.all(22),
          shrinkWrap: true,
          children: [
            Container(
              padding: const EdgeInsets.all(26),
              decoration: BoxDecoration(
                gradient: const LinearGradient(
                  colors: [Color(0xFF087BFF), Color(0xFF123B9B)],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
                borderRadius: BorderRadius.circular(28),
                boxShadow: const [BoxShadow(
                  color: Color(0x332563EB), blurRadius: 28,
                  offset: Offset(0, 14),
                )],
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Container(
                    width: 72, height: 72,
                    decoration: BoxDecoration(
                      color: Colors.white.withOpacity(.16),
                      borderRadius: BorderRadius.circular(22),
                      border: Border.all(color: Colors.white24),
                    ),
                    child: const Icon(Icons.assignment_turned_in_rounded,
                      color: Colors.white, size: 42),
                  ),
                  const SizedBox(height: 24),
                  const Text('CATAT NOKOS',
                    style: TextStyle(color: Colors.white, fontSize: 28,
                      fontWeight: FontWeight.w900, letterSpacing: 1)),
                  const SizedBox(height: 8),
                  const Text('Kelola data nomor dengan lebih praktis.',
                    style: TextStyle(color: Color(0xFFE5EEFF), fontSize: 15)),
                  const SizedBox(height: 24),
                  const _Feature(icon: Icons.person_outline, text: 'Catat nama dan nomor'),
                  const SizedBox(height: 12),
                  const _Feature(icon: Icons.sync_alt_rounded, text: 'Atur status tersedia atau terjual'),
                  const SizedBox(height: 12),
                  const _Feature(icon: Icons.cloud_done_outlined, text: 'Data tersimpan di akun kamu'),
                ],
              ),
            ),
            const SizedBox(height: 22),
            FilledButton.icon(
              onPressed: openCatatan,
              icon: const Icon(Icons.open_in_new_rounded),
              label: const Text('BUKA CATAT NOKOS'),
              style: FilledButton.styleFrom(
                backgroundColor: blue, foregroundColor: Colors.white,
                minimumSize: const Size.fromHeight(56),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(16)),
                textStyle: const TextStyle(fontWeight: FontWeight.w900),
              ),
            ),
            const SizedBox(height: 14),
            const Center(child: Text('Catat Nokos • Versi 1.0.0',
              style: TextStyle(color: Color(0xFF8493AD), fontSize: 12))),
            if (kIsWeb)
              const Padding(
                padding: EdgeInsets.only(top: 12),
                child: Text('Aplikasi web akan membuka halaman Catat Nokos pada tab browser.',
                  textAlign: TextAlign.center,
                  style: TextStyle(color: Color(0xFF718096), fontSize: 12)),
              ),
          ],
        ),
      ),
    ),
  );
}

class _Feature extends StatelessWidget {
  final IconData icon;
  final String text;
  const _Feature({required this.icon, required this.text});

  @override
  Widget build(BuildContext context) => Row(children: [
    Icon(icon, color: Colors.white, size: 21),
    const SizedBox(width: 12),
    Expanded(child: Text(text,
      style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w600))),
  ]);
}
