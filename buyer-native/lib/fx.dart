import 'dart:math';
import 'dart:ui';

import 'package:flutter/material.dart';

const night = Color(0xFF060B1A);
const cyan = Color(0xFF38E1FF);
const violet = Color(0xFF8B5CF6);
const soft = Color(0xFFA9B8D4);

ThemeData glassTheme() => ThemeData(
      useMaterial3: true,
      colorScheme: ColorScheme.fromSeed(seedColor: cyan, brightness: Brightness.dark),
      scaffoldBackgroundColor: night,
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: Colors.white.withValues(alpha: .06),
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
      ),
    );

/// Latar digital: cahaya bergerak, kisi, dan partikel naik.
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
    canvas.drawColor(night, BlendMode.src);
    void orb(Offset center, double radius, Color color) => canvas.drawCircle(
        center,
        radius,
        Paint()
          ..shader = RadialGradient(colors: [color, color.withValues(alpha: 0)])
              .createShader(Rect.fromCircle(center: center, radius: radius)));
    orb(Offset(size.width * (.1 + .2 * wave), size.height * .12), size.width * .9, cyan.withValues(alpha: .24));
    orb(Offset(size.width * (.95 - .2 * wave), size.height * .5), size.width * .95, violet.withValues(alpha: .28));
    final line = Paint()..color = cyan.withValues(alpha: .07);
    for (var x = 0.0; x < size.width; x += 34) {
      canvas.drawLine(Offset(x, 0), Offset(x, size.height), line);
    }
    for (var y = 0.0; y < size.height; y += 34) {
      canvas.drawLine(Offset(0, y), Offset(size.width, y), line);
    }
    final dot = Paint()..color = cyan;
    for (var n = 0; n < 16; n++) {
      final p = (t * (1 + n % 3) + n * .137) % 1.0;
      dot.color = cyan.withValues(alpha: .8 * sin(p * pi));
      canvas.drawCircle(Offset(size.width * ((n * .618) % 1), size.height * (1 - p)), 2, dot);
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
              color: Colors.white.withValues(alpha: .07),
              borderRadius: BorderRadius.circular(22),
              border: Border.all(color: cyan.withValues(alpha: .28)),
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
          RotationTransition(
            turns: _spin,
            child: Container(
              decoration: const BoxDecoration(
                shape: BoxShape.circle,
                gradient: SweepGradient(colors: [Colors.transparent, cyan, violet, Colors.transparent]),
              ),
            ),
          ),
          Container(margin: const EdgeInsets.all(3), decoration: const BoxDecoration(shape: BoxShape.circle, color: night)),
          ClipRRect(
            borderRadius: BorderRadius.circular(widget.size * .18),
            child: Image.asset('assets/logo.png', width: widget.size * .62, height: widget.size * .62),
          ),
        ]),
      );
}
