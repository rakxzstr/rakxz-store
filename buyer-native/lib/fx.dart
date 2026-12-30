import 'dart:math';

import 'package:flutter/material.dart';

const blue = Color(0xFF0B5FD0);

/// Pilihan terang/gelap, diatur pengguna dari halaman Profil.
final themeMode = ValueNotifier<ThemeMode>(ThemeMode.light);

bool get isDark => themeMode.value == ThemeMode.dark;
Color get pageColor => isDark ? const Color(0xFF0F172A) : const Color(0xFFF4F6FA);

ThemeData appTheme(Brightness brightness) {
  final dark = brightness == Brightness.dark;
  final scheme = ColorScheme.fromSeed(seedColor: blue, brightness: brightness).copyWith(
    primary: dark ? const Color(0xFF93C5FD) : blue,
    surface: dark ? const Color(0xFF1E293B) : Colors.white,
    onSurface: dark ? const Color(0xFFF1F5F9) : const Color(0xFF101B2D),
    onSurfaceVariant: dark ? const Color(0xFF94A3B8) : const Color(0xFF5C6A80),
    outlineVariant: dark ? const Color(0xFF334155) : const Color(0xFFE5E9F1),
  );
  return ThemeData(
    useMaterial3: true,
    colorScheme: scheme,
    scaffoldBackgroundColor: dark ? const Color(0xFF0F172A) : const Color(0xFFF4F6FA),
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
      AnimationController(vsync: this, duration: const Duration(seconds: 36))..repeat();

  @override
  void dispose() {
    clock.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    const name = 'RAKXZ STORE';
    return Center(
      child: AnimatedBuilder(
        animation: clock,
        builder: (context, _) {
          final t = clock.value * 36; // detik
          return Column(mainAxisSize: MainAxisSize.min, children: [
            SizedBox.square(
              dimension: 176,
              child: Stack(alignment: Alignment.center, children: [
                Positioned.fill(child: CustomPaint(painter: _Gyro(t))),
                Transform.scale(scale: 1 + .1 * pow(sin(pi * t / 1.4), 2), child: const OrbitLogo(size: 64)),
              ]),
            ),
            const SizedBox(height: 22),
            Semantics(
              label: name,
              child: ExcludeSemantics(
                child: Row(mainAxisSize: MainAxisSize.min, children: [
                  for (var i = 0; i < name.length; i++) _letter(context, name[i], (t - i * .09) % 2.2 / 2.2),
                ]),
              ),
            ),
            const SizedBox(height: 22),
            SizedBox(
              height: 22,
              child: Row(mainAxisSize: MainAxisSize.min, children: [
                for (var i = 0; i < 7; i++)
                  Container(
                    width: 6,
                    height: 7 + 15 * pow(sin(pi * (t - i * .1) / .9), 2).toDouble(),
                    margin: const EdgeInsets.symmetric(horizontal: 3),
                    decoration: BoxDecoration(color: blue, borderRadius: BorderRadius.circular(6)),
                  ),
              ]),
            ),
          ]);
        },
      ),
    );
  }

  // Huruf berputar bergiliran.
  Widget _letter(BuildContext context, String letter, double phase) {
    final turn = phase < .55 ? Curves.easeInOut.transform(phase / .55) : 0.0;
    final normal = Theme.of(context).colorScheme.onSurface;
    return Transform(
      alignment: Alignment.center,
      transform: Matrix4.identity()
        ..setEntry(3, 2, .003)
        ..rotateY(2 * pi * turn),
      child: Text(letter == ' ' ? '\u00a0' : letter,
          style: TextStyle(
              fontSize: 20,
              fontWeight: FontWeight.w800,
              letterSpacing: 2,
              color: Color.lerp(normal, blue, sin(pi * turn)))),
    );
  }
}

/// Giroskop: tiga lintasan elips dengan titik berlari di dalam segi enam.
class _Gyro extends CustomPainter {
  const _Gyro(this.t);
  final double t;

  @override
  void paint(Canvas canvas, Size size) {
    canvas.translate(size.width / 2, size.height / 2);
    final line = Paint()..style = PaintingStyle.stroke;

    canvas.save();
    canvas.rotate(2 * pi * t / 9);
    line
      ..color = const Color(0xB364B5F6)
      ..strokeWidth = 1.5;
    for (var side = 0; side < 6; side++) {
      final from = Offset.fromDirection(-pi / 2 + side * pi / 3, 84);
      final to = Offset.fromDirection(-pi / 2 + (side + 1) * pi / 3, 84);
      for (var d = 0.0; d < 84; d += 42) {
        canvas.drawLine(Offset.lerp(from, to, d / 84)!, Offset.lerp(from, to, (d + 26) / 84)!, line);
      }
    }
    canvas.restore();

    canvas.rotate(-2 * pi * t / 6);
    for (var i = 0; i < 3; i++) {
      canvas.save();
      canvas.rotate(i * pi / 3);
      line
        ..color = blue.withValues(alpha: .45)
        ..strokeWidth = 1.6;
      canvas.drawOval(Rect.fromCenter(center: Offset.zero, width: 152, height: 58), line);
      final a = 2 * pi * t / (1.5 + i * .35);
      canvas.drawCircle(Offset(76 * cos(a), 29 * sin(a)), 5, Paint()..color = blue);
      canvas.restore();
    }
  }

  @override
  bool shouldRepaint(_Gyro old) => old.t != t;
}
