import 'package:flutter/material.dart';

const blue = Color(0xFF2563EB);

/// Pilihan terang/gelap, diatur pengguna dari halaman Profil.
final themeMode = ValueNotifier<ThemeMode>(ThemeMode.light);

bool get isDark => themeMode.value == ThemeMode.dark;
Color get pageColor => isDark ? const Color(0xFF0F172A) : Colors.white;

ThemeData appTheme(Brightness brightness) {
  final dark = brightness == Brightness.dark;
  final scheme = ColorScheme.fromSeed(seedColor: blue, brightness: brightness).copyWith(
    primary: dark ? const Color(0xFF93C5FD) : blue,
    surface: dark ? const Color(0xFF1E293B) : Colors.white,
    onSurface: dark ? const Color(0xFFF1F5F9) : const Color(0xFF111827),
    onSurfaceVariant: dark ? const Color(0xFF94A3B8) : const Color(0xFF64748B),
    outlineVariant: dark ? const Color(0xFF334155) : const Color(0xFFE2E8F0),
  );
  return ThemeData(
    useMaterial3: true,
    colorScheme: scheme,
    scaffoldBackgroundColor: dark ? const Color(0xFF0F172A) : Colors.white,
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: blue,
        foregroundColor: Colors.white,
        minimumSize: const Size.fromHeight(48),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(border: OutlineInputBorder(borderRadius: BorderRadius.circular(12))),
  );
}

/// Latar polos.
class TechBackground extends StatelessWidget {
  const TechBackground({super.key, required this.child});
  final Widget child;
  @override
  Widget build(BuildContext context) =>
      ColoredBox(color: Theme.of(context).scaffoldBackgroundColor, child: child);
}

class GlassCard extends StatelessWidget {
  const GlassCard({super.key, required this.child});
  final Widget child;
  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: scheme.surface,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: scheme.outlineVariant),
        boxShadow: const [BoxShadow(color: Color(0x14000000), blurRadius: 24, offset: Offset(0, 8))],
      ),
      child: child,
    );
  }
}

class OrbitLogo extends StatelessWidget {
  const OrbitLogo({super.key, this.size = 96});
  final double size;
  @override
  Widget build(BuildContext context) => ClipRRect(
        borderRadius: BorderRadius.circular(size * .24),
        child: Image.asset('assets/logo.png', width: size, height: size),
      );
}

class TechLoader extends StatelessWidget {
  const TechLoader({super.key});
  @override
  Widget build(BuildContext context) => const Center(
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          OrbitLogo(),
          SizedBox(height: 16),
          Text('RAKXZ STORE', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800)),
          SizedBox(height: 20),
          SizedBox.square(dimension: 28, child: CircularProgressIndicator(strokeWidth: 3)),
        ]),
      );
}
