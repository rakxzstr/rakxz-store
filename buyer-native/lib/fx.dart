import 'dart:math';
import 'dart:ui';

import 'package:flutter/material.dart';

const navy = Color(0xFF153E8A); // latar: biru tua yang cerah
const sky = Color(0xFF9CC9FF);
const bright = Color(0xFFE0F2FF);
const accent = Color(0xFF2F7DE8);
const soft = Color(0xFFB4CCF0);

ThemeData glassTheme() {
  final scheme = ColorScheme.fromSeed(seedColor: accent, brightness: Brightness.dark)
      .copyWith(primary: sky, onSurface: Colors.white, surface: const Color(0xFF1A4696));
  return ThemeData(
    useMaterial3: true,
    colorScheme: scheme,
    scaffoldBackgroundColor: navy,
    filledButtonTheme:
        FilledButtonThemeData(style: FilledButton.styleFrom(backgroundColor: accent, foregroundColor: Colors.white)),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: Colors.white.withValues(alpha: .10),
      border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
    ),
  );
}

/// Latar "tata surya": planet-planet mengorbit planet bercincin, dengan bintang berkelip.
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

  // jari-jari orbit, ukuran planet, putaran per 24 detik, posisi awal, warna, warna bayangan
  static const _planets = [
    (.27, .022, 4, 0.0, Color(0xFFFFD48A), Color(0xFFE09B45)),
    (.39, .034, 3, 2.2, Color(0xFF8FD0FF), Color(0xFF4A93E0)),
    (.52, .027, 2, 4.1, Color(0xFFFF9D8A), Color(0xFFD85F55)),
    (.66, .046, 1, 1.1, Color(0xFFB9E4C9), Color(0xFF68AD8A)),
  ];

  @override
  void paint(Canvas canvas, Size size) {
    final t = clock.value, w = size.width, h = size.height;
    double frac(double v) => v - v.floorToDouble();
    final fill = Paint();
    final stroke = Paint()..style = PaintingStyle.stroke;
    void circle(Offset c, double r, Color color) => canvas.drawCircle(c, r, fill..color = color);

    canvas.drawColor(navy, BlendMode.src);
    for (var n = 0; n < 46; n++) {
      final glow = .5 + .5 * sin(t * 16 * pi + n * 2.4);
      circle(Offset(w * frac(n * .618 + .05), h * frac(n * .414 + .02)), .6 + glow,
          bright.withValues(alpha: .12 + .45 * glow));
    }

    const flat = .42, lean = -.3;
    final center = Offset(w / 2, h * .42);
    final core = w * .13;
    Offset point(double radius, double a) {
      final x = w * radius * cos(a), y = w * radius * flat * sin(a);
      return center + Offset(x * cos(lean) - y * sin(lean), x * sin(lean) + y * cos(lean));
    }

    void ellipse(double rx, double ry, double from, double sweep, Color color, double width) {
      canvas.save();
      canvas.translate(center.dx, center.dy);
      canvas.rotate(lean);
      canvas.drawArc(Rect.fromCenter(center: Offset.zero, width: rx * 2, height: ry * 2), from, sweep, false,
          stroke
            ..color = color
            ..strokeWidth = width);
      canvas.restore();
    }

    for (final (radius, _, _, _, _, _) in _planets) {
      ellipse(w * radius, w * radius * flat, 0, 2 * pi, sky.withValues(alpha: .24), 1);
    }

    void show((double, double, int, double, Color, Color) body) {
      final (radius, scale, speed, start, color, shade) = body;
      final a = t * 2 * pi * speed + start, r = w * scale;
      for (var k = 14; k >= 1; k--) {
        circle(point(radius, a - k * .045), r * (1 - k / 16) * .55, bright.withValues(alpha: .34 * (1 - k / 15)));
      }
      final at = point(radius, a);
      circle(at, r * 1.9, sky.withValues(alpha: .12));
      circle(at, r, shade);
      circle(at - Offset(r, r) * .22, r * .74, color);
      circle(at - Offset(r * .38, r * .4), r * .2, Colors.white.withValues(alpha: .75));
      if (radius > .6) {
        final m = t * 16 * pi;
        circle(at + Offset(r * 1.9 * cos(m), r * .9 * sin(m)), r * .26, bright);
      }
    }

    bool front((double, double, int, double, Color, Color) p) => sin(t * 2 * pi * p.$3 + p.$4) >= 0;
    void ring(double from) {
      ellipse(core * 1.75, core * .5, from, pi, bright.withValues(alpha: .8), 3);
      ellipse(core * 1.48, core * .42, from, pi, sky.withValues(alpha: .35), 7);
    }

    _planets.where((p) => !front(p)).forEach(show);
    ring(pi);
    circle(center, core * 1.35, const Color(0xFF60A5FA).withValues(alpha: .16));
    circle(center, core, const Color(0xFF2F6FD0));
    circle(center - Offset(core, core) * .16, core * .8, const Color(0xFF4F97EE));
    circle(center - Offset(core * .34, core * .36), core * .3, Colors.white.withValues(alpha: .35));
    ring(0);
    _planets.where(front).forEach(show);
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
              color: const Color(0xFF245AB4).withValues(alpha: .55),
              borderRadius: BorderRadius.circular(22),
              border: Border.all(color: sky.withValues(alpha: .42)),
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
        ..color = sky.withValues(alpha: .4 * (1 - p)));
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

    arcs(r * .94, t * 2 * pi, 2, 1.9, 4, bright);
    arcs(r * .78, -t * 4 * pi, 3, 1.1, 3, const Color(0xFF60A5FA));
    arcs(r * .62, t * 6 * pi, 12, .2, 2, sky);
    // Titik yang mengorbit
    final dot = Paint()..color = bright;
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
                              color: Color.lerp(Colors.white, sky, wave(n)))),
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
                            color: Color.lerp(accent, bright, wave(n)), borderRadius: BorderRadius.circular(3)),
                      ),
                  ]),
                ),
              ]);
            },
          ),
        ]),
      );
}
