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

/// Latar rapi: kisi halus, cahaya di garis kisi, busur di sudut, dan ombak lembut. Warna datar.
class TechBackground extends StatefulWidget {
  const TechBackground({super.key, required this.child});
  final Widget child;
  @override
  State<TechBackground> createState() => _TechBackgroundState();
}

class _TechBackgroundState extends State<TechBackground> with SingleTickerProviderStateMixin {
  late final _clock = AnimationController(vsync: this, duration: const Duration(seconds: 24))..repeat();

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
    final t = clock.value, w = size.width, h = size.height;
    const step = 36.0;
    double frac(double v) => v - v.floorToDouble();
    final fill = Paint();
    final stroke = Paint()..style = PaintingStyle.stroke;
    void rect(double x, double y, double rw, double rh, Color color) =>
        canvas.drawRect(Rect.fromLTWH(x, y, rw, rh), fill..color = color);
    void circle(Offset c, double r, Color color) => canvas.drawCircle(c, r, fill..color = color);

    canvas.drawColor(ice, BlendMode.src);
    final left = (w % step) / 2;
    for (var x = left; x <= w; x += step) {
      rect(x, 0, 1, h, deep.withValues(alpha: .09));
    }
    for (var y = step; y < h; y += step) {
      rect(0, y, w, 1, deep.withValues(alpha: .09));
    }
    for (var x = left; x <= w; x += step * 2) {
      for (var y = step; y < h; y += step * 2) {
        circle(Offset(x + .5, y + .5), 1.6, deep.withValues(alpha: .28));
      }
    }
    final columns = (w / step).floor();
    const places = [.2, .5, .8];
    for (var n = 0; n < places.length; n++) {
      final x = left + step * (columns * places[n]).round();
      final head = frac(t * 3 + n / 3) * (h + 160);
      for (var k = 0; k < 14; k++) {
        rect(x - .5, head - (k + 1) * 9, 2, 9, deep.withValues(alpha: .55 * (1 - k / 14)));
      }
      circle(Offset(x + .5, head), 3, const Color(0xFF0EA5E9));
    }
    const sizes = [.3, .45, .6];
    for (var n = 0; n < sizes.length; n++) {
      final box = Rect.fromCircle(center: Offset(w, 0), radius: w * sizes[n]);
      final sweep = pi / 2 + (.5 - .5 * cos(t * 4 * pi + n * .9)) * (pi / 2 - .5);
      canvas.drawArc(box, pi / 2, pi / 2, false, stroke
        ..color = deep.withValues(alpha: .14)
        ..strokeWidth = 1.5);
      canvas.drawArc(box, sweep, .5, false, stroke
        ..color = deep.withValues(alpha: .55)
        ..strokeWidth = 3);
    }
    // level, tinggi, jumlah gelombang, kecepatan, geser, ketebalan warna
    const layers = [
      [.80, 16.0, 1.0, 1.0, 0.0, .20],
      [.85, 20.0, 1.3, -1.0, 2.0, .26],
      [.91, 14.0, 1.6, 2.0, 4.0, .34],
    ];
    for (final [level, height, waves, speed, shift, alpha] in layers) {
      double crest(double x) => h * level + height * sin(x / w * 2 * pi * waves + t * 2 * pi * speed + shift);
      final path = Path()..moveTo(0, crest(0));
      for (var x = 8.0; x < w + 8; x += 8) {
        path.lineTo(x, crest(x));
      }
      canvas.drawPath(path, stroke
        ..color = deep.withValues(alpha: alpha + .12)
        ..strokeWidth = 1.5);
      path
        ..lineTo(w + 8, h)
        ..lineTo(0, h)
        ..close();
      canvas.drawPath(path, fill..color = sky.withValues(alpha: alpha));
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

/// Logo di tengah cincin berlapis yang berputar, dengan titik mengorbit dan gelombang.
class OrbitLogo extends StatefulWidget {
  const OrbitLogo({super.key, this.size = 130});
  final double size;
  @override
  State<OrbitLogo> createState() => _OrbitLogoState();
}

class _OrbitLogoState extends State<OrbitLogo> with SingleTickerProviderStateMixin {
  late final _clock = AnimationController(vsync: this, duration: const Duration(seconds: 4))..repeat();

  @override
  void dispose() {
    _clock.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => SizedBox.square(
        dimension: widget.size,
        child: Stack(alignment: Alignment.center, children: [
          Positioned.fill(child: CustomPaint(painter: _OrbitPainter(_clock))),
          AnimatedBuilder(
            animation: _clock,
            builder: (context, child) => Transform.scale(scale: 1 + .07 * sin(_clock.value * 8 * pi), child: child),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(widget.size * .12),
              child: Image.asset('assets/logo.png', width: widget.size * .42, height: widget.size * .42),
            ),
          ),
        ]),
      );
}

class _OrbitPainter extends CustomPainter {
  _OrbitPainter(this.clock) : super(repaint: clock);
  final Animation<double> clock;

  @override
  void paint(Canvas canvas, Size size) {
    final t = clock.value, center = size.center(Offset.zero), r = size.width / 2;
    final paint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round;
    // Gelombang yang melebar
    for (var n = 0; n < 2; n++) {
      final p = (t * 2 + n / 2) % 1.0;
      canvas.drawCircle(center, r * (.45 + .75 * p), paint
        ..strokeWidth = 2
        ..color = deep.withValues(alpha: .35 * (1 - p)));
    }
    // Tiga lapis busur dengan arah dan kecepatan berbeda
    void arcs(double radius, double turn, int count, double sweep, double width, Color color) {
      for (var k = 0; k < count; k++) {
        canvas.drawArc(Rect.fromCircle(center: center, radius: radius), turn + k * 2 * pi / count, sweep, false,
            paint
              ..strokeWidth = width
              ..color = color);
      }
    }

    arcs(r * .94, t * 2 * pi, 2, 1.9, 4, deep);
    arcs(r * .78, -t * 4 * pi, 3, 1.1, 3, const Color(0xFF38BDF8));
    arcs(r * .62, t * 6 * pi, 12, .2, 2, sky);
    // Titik yang mengorbit
    final dot = Paint()..color = const Color(0xFF0EA5E9);
    for (var n = 0; n < 3; n++) {
      final a = t * 2 * pi * (n + 1) + n * 2.1;
      canvas.drawCircle(center + Offset(cos(a), sin(a)) * r * (.94 - n * .16), 5.0 - n, dot);
    }
  }

  @override
  bool shouldRepaint(_OrbitPainter old) => false;
}

/// Layar loading: logo mengorbit, nama toko yang bergelombang, dan batang sinyal.
class TechLoader extends StatefulWidget {
  const TechLoader({super.key});
  @override
  State<TechLoader> createState() => _TechLoaderState();
}

class _TechLoaderState extends State<TechLoader> with SingleTickerProviderStateMixin {
  late final _clock = AnimationController(vsync: this, duration: const Duration(milliseconds: 1600))..repeat();

  @override
  void dispose() {
    _clock.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Center(
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          const OrbitLogo(size: 180),
          const SizedBox(height: 28),
          AnimatedBuilder(
            animation: _clock,
            builder: (context, _) {
              double wave(int n) => max(0.0, sin(_clock.value * 2 * pi - n * .55));
              const name = 'RAKXZ STORE';
              return Column(children: [
                Row(mainAxisSize: MainAxisSize.min, children: [
                  for (var n = 0; n < name.length; n++)
                    Transform.translate(
                      offset: Offset(0, -8 * wave(n)),
                      child: Text(name[n] == ' ' ? '\u00a0' : name[n],
                          style: TextStyle(
                              fontSize: 22,
                              fontWeight: FontWeight.w900,
                              letterSpacing: 3,
                              color: Color.lerp(ink, deep, wave(n)))),
                    ),
                ]),
                const SizedBox(height: 16),
                SizedBox(
                  height: 26,
                  child: Row(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.end, children: [
                    for (var n = 0; n < 7; n++)
                      Container(
                        width: 6,
                        height: 7 + 19 * wave(n),
                        margin: const EdgeInsets.symmetric(horizontal: 3),
                        decoration: BoxDecoration(
                            color: Color.lerp(sky, deep, wave(n)), borderRadius: BorderRadius.circular(3)),
                      ),
                  ]),
                ),
              ]);
            },
          ),
        ]),
      );
}
