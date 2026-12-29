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

/// Latar "globe digital": bintang, globe titik berputar, orbit, dan lantai kisi bergerak.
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

    canvas.drawColor(navy, BlendMode.src);
    final horizon = h * .76;
    for (var n = 0; n < 40; n++) {
      final glow = .5 + .5 * sin(t * 16 * pi + n * 2.4);
      circle(Offset(w * frac(n * .618 + .05), horizon * frac(n * .414 + .02)), .8 + glow,
          bright.withValues(alpha: .15 + .45 * glow));
    }
    final center = Offset(w / 2, h * .4);
    final radius = w * .4, spin = t * 4 * pi;
    const tilt = .42;
    circle(center, radius * 1.06, const Color(0xFF60A5FA).withValues(alpha: .10));
    for (var la = -4; la <= 4; la++) {
      final lat = la * pi / 10;
      for (var lo = 0; lo < 28; lo++) {
        final lon = lo * 2 * pi / 28 + spin;
        final x = cos(lat) * sin(lon), y0 = sin(lat), z0 = cos(lat) * cos(lon);
        final y = y0 * cos(tilt) - z0 * sin(tilt), z = y0 * sin(tilt) + z0 * cos(tilt);
        final depth = (z + 1) / 2;
        circle(center + Offset(x, y) * radius, .8 + 1.8 * depth, sky.withValues(alpha: .12 + .6 * depth));
      }
    }
    // ukuran, kepipihan, kemiringan, kecepatan, geser
    const orbits = [
      [1.28, .34, -.35, 3.0, 0.0],
      [1.16, .5, .55, -4.0, 2.0],
    ];
    for (final [scale, flat, lean, speed, shift] in orbits) {
      Offset at(double a) {
        final x = radius * scale * cos(a), y = radius * scale * flat * sin(a);
        return center + Offset(x * cos(lean) - y * sin(lean), x * sin(lean) + y * cos(lean));
      }

      for (var k = 0; k < 72; k++) {
        line(at(k * 2 * pi / 72), at((k + 1) * 2 * pi / 72), sky.withValues(alpha: .28), 1);
      }
      final head = t * 2 * pi * speed + shift, back = speed > 0 ? -1 : 1;
      for (var k = 11; k >= 0; k--) {
        circle(at(head + back * k * .07), 4 - k * .28, bright.withValues(alpha: .95 - k * .075));
      }
    }
    for (var k = -9; k <= 9; k++) {
      line(Offset(w / 2 + k * w * .055, horizon), Offset(w / 2 + k * w * .3, h),
          const Color(0xFF60A5FA).withValues(alpha: .35), 1);
    }
    for (var i = 0; i < 9; i++) {
      final p = frac(i / 9 + t * 12), y = horizon + (h - horizon) * p * p;
      line(Offset(0, y), Offset(w, y), sky.withValues(alpha: .08 + .5 * p), 1 + p);
    }
    line(Offset(0, horizon), Offset(w, horizon), bright.withValues(alpha: .75), 2);
    line(Offset(0, horizon), Offset(w, horizon), const Color(0xFF60A5FA).withValues(alpha: .25), 10);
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
