import 'dart:math';
import 'dart:ui';

import 'package:flutter/material.dart';

const ice = Color(0xFFD7F0FD);
const sky = Color(0xFF7DD3FC);
const deep = Color(0xFF0284C7);
const ink = Color(0xFF06283D);
const soft = Color(0xFF45637A);

ThemeData glassTheme() {
  final scheme = ColorScheme.fromSeed(seedColor: sky).copyWith(primary: deep, onSurface: ink);
  return ThemeData(
    useMaterial3: true,
    colorScheme: scheme,
    scaffoldBackgroundColor: ice,
    filledButtonTheme: FilledButtonThemeData(style: FilledButton.styleFrom(backgroundColor: sky, foregroundColor: ink)),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: Colors.white.withValues(alpha: .65),
      border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
    ),
  );
}

/// Latar digital: lingkaran bergerak, kisi, garis pemindai, dan partikel naik. Tanpa gradasi.
class TechBackground extends StatefulWidget {
  const TechBackground({super.key, required this.child});
  final Widget child;
  @override
  State<TechBackground> createState() => _TechBackgroundState();
}

class _TechBackgroundState extends State<TechBackground> with SingleTickerProviderStateMixin {
  late final _clock = AnimationController(vsync: this, duration: const Duration(seconds: 18))..repeat();

  @override
  void dispose() {
    _clock.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Stack(fit: StackFit.expand, children: [
        RepaintBoundary(child: CustomPaint(painter: _TechPainter(_clock))),
        widget.child,
      ]);
}

class _TechPainter extends CustomPainter {
  _TechPainter(this.clock) : super(repaint: clock);
  final Animation<double> clock;

  @override
  void paint(Canvas canvas, Size size) {
    final t = clock.value, wave = sin(t * 2 * pi);
    canvas.drawColor(ice, BlendMode.src);
    void orb(Offset center, double radius, Color color) => canvas.drawCircle(center, radius, Paint()..color = color);
    orb(Offset(size.width * (.02 + .2 * wave), size.height * .06), size.width * .55, sky.withValues(alpha: .45));
    orb(Offset(size.width * (1.05 - .2 * wave), size.height * .55), size.width * .6,
        const Color(0xFFBAE6FD).withValues(alpha: .75));
    final line = Paint()..color = deep.withValues(alpha: .09);
    for (var x = 0.0; x < size.width; x += 34) {
      canvas.drawLine(Offset(x, 0), Offset(x, size.height), line);
    }
    for (var y = 0.0; y < size.height; y += 34) {
      canvas.drawLine(Offset(0, y), Offset(size.width, y), line);
    }
    canvas.drawRect(Rect.fromLTWH(0, size.height * ((t * 2.5) % 1), size.width, 2),
        Paint()..color = deep.withValues(alpha: .3));
    final dot = Paint();
    for (var n = 0; n < 16; n++) {
      final p = (t * (1 + n % 3) + n * .137) % 1.0;
      dot.color = deep.withValues(alpha: .7 * sin(p * pi));
      canvas.drawCircle(Offset(size.width * ((n * .618) % 1), size.height * (1 - p)), 2.5, dot);
    }
  }

  @override
  bool shouldRepaint(_TechPainter old) => false;
}

class GlassCard extends StatelessWidget {
  const GlassCard({super.key, required this.child});
  final Widget child;
  @override
  Widget build(BuildContext context) => ClipRRect(
        borderRadius: BorderRadius.circular(22),
        child: BackdropFilter(
          filter: ImageFilter.blur(sigmaX: 14, sigmaY: 14),
          child: Container(
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(
              color: Colors.white.withValues(alpha: .55),
              borderRadius: BorderRadius.circular(22),
              border: Border.all(color: Colors.white),
            ),
            child: child,
          ),
        ),
      );
}

/// Logo dengan cincin berputar, dipakai di login dan saat memuat.
class OrbitLogo extends StatefulWidget {
  const OrbitLogo({super.key, this.size = 110});
  final double size;
  @override
  State<OrbitLogo> createState() => _OrbitLogoState();
}

class _OrbitLogoState extends State<OrbitLogo> with SingleTickerProviderStateMixin {
  late final _spin = AnimationController(vsync: this, duration: const Duration(seconds: 3))..repeat();

  @override
  void dispose() {
    _spin.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => SizedBox.square(
        dimension: widget.size,
        child: Stack(alignment: Alignment.center, children: [
          Positioned.fill(child: RotationTransition(turns: _spin, child: CustomPaint(painter: _ArcPainter()))),
          ClipRRect(
            borderRadius: BorderRadius.circular(widget.size * .18),
            child: Image.asset('assets/logo.png', width: widget.size * .62, height: widget.size * .62),
          ),
        ]),
      );
}

class _ArcPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final rect = (Offset.zero & size).deflate(3);
    final paint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 4
      ..strokeCap = StrokeCap.round
      ..color = deep;
    canvas.drawArc(rect, 0, 2, false, paint);
    canvas.drawArc(rect, pi, 2, false, paint..color = sky);
  }

  @override
  bool shouldRepaint(_ArcPainter old) => false;
}
