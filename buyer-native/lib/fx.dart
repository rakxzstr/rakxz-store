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

/// Latar "jaringan digital": simpul terhubung, heksagon, jalur data, dan radar. Warna datar.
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
    double frac(double v) => v - v.floorToDouble();
    final fill = Paint();
    final stroke = Paint()..style = PaintingStyle.stroke;
    void circle(Offset c, double r, Color color) => canvas.drawCircle(c, r, fill..color = color);
    void line(Offset a, Offset b, Color color, double width) => canvas.drawLine(a, b, stroke
      ..color = color
      ..strokeWidth = width);

    canvas.drawColor(ice, BlendMode.src);
    circle(Offset(w * (.05 + .2 * sin(t * 2 * pi)), h * .08), w * .5, sky.withValues(alpha: .35));
    circle(Offset(w * (1.02 - .2 * sin(t * 2 * pi)), h * .6), w * .58, const Color(0xFFBAE6FD).withValues(alpha: .65));

    for (var n = 0; n < 3; n++) {
      final p = frac(t * 6 + n / 3);
      canvas.drawCircle(Offset(w * .86, h * .2), w * .55 * p, stroke
        ..color = deep.withValues(alpha: .42 * (1 - p))
        ..strokeWidth = 2);
    }
    for (var n = 0; n < 6; n++) {
      final c = Offset(w * frac(n * .381 + .1) + 18 * sin(t * 4 * pi + n),
          h * frac(n * .618 + .15) + 24 * cos(t * 6 * pi + n * 2));
      final r = 16.0 + (n % 3) * 11, turn = t * 2 * pi * (n.isOdd ? 2 : -2);
      Offset corner(int k) => c + Offset(cos(turn + k * pi / 3), sin(turn + k * pi / 3)) * r;
      for (var k = 0; k < 6; k++) {
        line(corner(k), corner(k + 1), deep.withValues(alpha: .46), 1.5);
      }
    }
    final nodes = List.generate(
        24,
        (n) => Offset(w * frac(n * .618 + .07) + 26 * sin(t * 2 * pi * (1 + n % 3) + n),
            h * frac(n * .414 + .03) + 32 * cos(t * 2 * pi * (1 + n % 2) + n * 1.7)));
    final reach = w * .3;
    for (var i = 0; i < nodes.length; i++) {
      for (var j = i + 1; j < nodes.length; j++) {
        final d = (nodes[i] - nodes[j]).distance;
        if (d < reach) line(nodes[i], nodes[j], deep.withValues(alpha: .48 * (1 - d / reach)), 1);
      }
      circle(nodes[i], i % 4 == 0 ? 3.5 : 2, deep.withValues(alpha: .72));
    }
    for (var n = 0; n < 4; n++) {
      final y = h * (.18 + n * .22), bend = w * (.3 + .12 * n), drop = n.isOdd ? -46.0 : 46.0;
      final path = Path()
        ..moveTo(0, y)
        ..lineTo(bend, y)
        ..lineTo(bend + 46, y + drop)
        ..lineTo(w, y + drop);
      canvas.drawPath(path, stroke
        ..color = deep.withValues(alpha: .24)
        ..strokeWidth = 1.5);
      final metric = path.computeMetrics().first;
      final head = frac(t * (4 + n) + n * .27);
      for (var k = 0; k < 6; k++) {
        final at = metric.getTangentForOffset(metric.length * max(0.0, head - k * .018));
        if (at != null) circle(at.position, 3.4 - k * .45, const Color(0xFF0EA5E9).withValues(alpha: .9 - k * .14));
      }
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
