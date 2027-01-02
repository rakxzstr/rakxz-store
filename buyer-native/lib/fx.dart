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

/// Layar loading saat aplikasi dibuka: logo melompat masuk, gelombang, cincin sapuan, dan ikon mengorbit.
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

  // Potongan waktu intro, 0 sampai 1.
  static double _part(double t, double from, double length, [Curve curve = Curves.easeOut]) =>
      curve.transform(((t - from) / length).clamp(0.0, 1.0));

  @override
  Widget build(BuildContext context) {
    const name = 'RAKXZ STORE';
    const icons = [Icons.shopping_bag, Icons.sim_card, Icons.sports_esports, Icons.bolt];
    const colors = [Color(0xFF0B5FD0), Color(0xFF16A34A), Color(0xFF8B5CF6), Color(0xFFEA580C)];
    return Center(
      child: AnimatedBuilder(
        animation: clock,
        builder: (context, _) {
          final t = clock.value * 36; // detik
          final normal = Theme.of(context).colorScheme.onSurface;
          return Column(mainAxisSize: MainAxisSize.min, children: [
            SizedBox.square(
              dimension: 220,
              child: Stack(alignment: Alignment.center, children: [
                Positioned.fill(child: CustomPaint(painter: _Pulse(t))),
                for (var i = 0; i < icons.length; i++)
                  Transform.translate(
                    offset: Offset.fromDirection(
                        t * 2.2 + i * pi / 2, 86 * _part(t, .1 + i * .08, .5, Curves.easeOutBack)),
                    child: Opacity(
                      opacity: _part(t, .1 + i * .08, .3),
                      child: Container(
                        width: 32,
                        height: 32,
                        decoration: BoxDecoration(color: colors[i], shape: BoxShape.circle),
                        child: Icon(icons[i], size: 18, color: Colors.white),
                      ),
                    ),
                  ),
                Transform.scale(
                  scale: _part(t, 0, .7, Curves.elasticOut) * (1 + .05 * sin(t * 4)),
                  child: const OrbitLogo(size: 84),
                ),
              ]),
            ),
            const SizedBox(height: 18),
            Semantics(
              label: name,
              child: ExcludeSemantics(
                child: Row(mainAxisSize: MainAxisSize.min, children: [
                  for (var i = 0; i < name.length; i++)
                    Transform.translate(
                      offset: Offset(0, 18 * (1 - _part(t, .15 + i * .04, .35, Curves.easeOutBack)) -
                          4 * pow(max(0, sin((t - i * .1) * 4)), 3).toDouble()),
                      child: Opacity(
                        opacity: _part(t, .15 + i * .04, .25),
                        child: Text(name[i] == ' ' ? '\u00a0' : name[i],
                            style: TextStyle(
                                fontSize: 22,
                                fontWeight: FontWeight.w900,
                                letterSpacing: 2,
                                color: i > 5 ? blue : normal)),
                      ),
                    ),
                ]),
              ),
            ),
            const SizedBox(height: 18),
            // Garis cahaya yang berjalan bolak-balik.
            ClipRRect(
              borderRadius: BorderRadius.circular(6),
              child: Container(
                width: 150,
                height: 5,
                color: blue.withValues(alpha: .15),
                alignment: Alignment(sin(t * 3.2), 0),
                child: Container(
                  width: 60,
                  decoration: BoxDecoration(color: blue, borderRadius: BorderRadius.circular(6)),
                ),
              ),
            ),
          ]);
        },
      ),
    );
  }
}

/// Gelombang melebar dan dua busur cahaya yang berputar berlawanan.
class _Pulse extends CustomPainter {
  const _Pulse(this.t);
  final double t;

  @override
  void paint(Canvas canvas, Size size) {
    final center = size.center(Offset.zero);
    for (var i = 0; i < 3; i++) {
      final p = (t / 1.8 + i / 3) % 1;
      canvas.drawCircle(center, 46 + 62 * p, Paint()..color = blue.withValues(alpha: .16 * (1 - p)));
    }
    for (final (radius, speed, color) in const [(62.0, 3.4, Color(0xFF0B5FD0)), (106.0, -2.0, Color(0xFF38BDF8))]) {
      final arc = Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 3
        ..strokeCap = StrokeCap.round
        ..color = color;
      final box = Rect.fromCircle(center: center, radius: radius);
      canvas.drawArc(box, t * speed, pi * .6, false, arc);
      canvas.drawArc(box, t * speed + pi, pi * .25, false, arc);
    }
  }

  @override
  bool shouldRepaint(_Pulse old) => old.t != t;
}
