import 'dart:math';

import 'package:flutter/material.dart';

const blue = Color(0xFF1E88E5);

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

/// Layar loading: sama dengan yang di website (public/rk-ui.js).
class TechLoader extends StatefulWidget {
  const TechLoader({super.key});
  @override
  State<TechLoader> createState() => _TechLoaderState();
}

class _TechLoaderState extends State<TechLoader> with SingleTickerProviderStateMixin {
  late final AnimationController clock =
      AnimationController(vsync: this, duration: const Duration(seconds: 12))..repeat();

  @override
  void dispose() {
    clock.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    const name = 'RAKXZ STORE';
    return Center(
      child: AnimatedBuilder(
        animation: clock,
        builder: (context, _) {
          final t = clock.value * 12; // detik
          return Column(mainAxisSize: MainAxisSize.min, children: [
            SizedBox.square(
              dimension: 148,
              child: Stack(alignment: Alignment.center, children: [
                Positioned.fill(child: CustomPaint(painter: _Rings(t))),
                Transform.scale(scale: 1 + .09 * pow(sin(pi * t / 1.4), 2), child: const OrbitLogo(size: 76)),
              ]),
            ),
            const SizedBox(height: 22),
            Semantics(
              label: name,
              child: ExcludeSemantics(
                child: Row(mainAxisSize: MainAxisSize.min, children: [
                  for (var i = 0; i < name.length; i++)
                    Transform.translate(
                      offset: Offset(0, -7 * max(0.0, sin(2 * pi * (t - i * .08) / 1.3))),
                      child: Text(name[i] == ' ' ? '\u00a0' : name[i],
                          style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800, letterSpacing: 2)),
                    ),
                ]),
              ),
            ),
            const SizedBox(height: 22),
            ClipRRect(
              borderRadius: BorderRadius.circular(9),
              child: Container(
                width: 168,
                height: 5,
                color: dark ? const Color(0xFF1E3A5F) : const Color(0xFFE3F2FD),
                alignment: Alignment(-2.6 + 5.2 * Curves.easeInOut.transform(t / 1.2 % 1), 0),
                child: const FractionallySizedBox(widthFactor: .45, heightFactor: 1, child: ColoredBox(color: blue)),
              ),
            ),
          ]);
        },
      ),
    );
  }
}

/// Dua cincin yang berputar berlawanan arah.
class _Rings extends CustomPainter {
  const _Rings(this.t);
  final double t;

  @override
  void paint(Canvas canvas, Size size) {
    final center = size.center(Offset.zero);
    final line = Paint()
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round;
    final outer = 2 * pi * t / 1.5;
    canvas.drawArc(Rect.fromCircle(center: center, radius: 70), outer, 1.7, false,
        line..color = blue..strokeWidth = 4);
    canvas.drawCircle(center + Offset(cos(outer - .5), sin(outer - .5)) * 70, 4, Paint()..color = blue);
    final inner = -2 * pi * t / 1.1;
    line
      ..color = const Color(0xFF64B5F6)
      ..strokeWidth = 3;
    for (var i = 0; i < 2; i++) {
      canvas.drawArc(Rect.fromCircle(center: center, radius: 58), inner + i * pi, 1.05, false, line);
    }
  }

  @override
  bool shouldRepaint(_Rings old) => old.t != t;
}
