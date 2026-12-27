import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:rakxz_store/fx.dart';

void main() {
  testWidgets('rekam layar loading', (tester) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final fonts = '${Platform.environment['FLUTTER_ROOT']}/bin/cache/artifacts/material_fonts';
    await tester.runAsync(() async {
      final loader = FontLoader('Roboto');
      for (final name in ['Roboto-Regular.ttf', 'Roboto-Black.ttf']) {
        loader.addFont(File('$fonts/$name').readAsBytes().then((b) => ByteData.view(b.buffer)));
      }
      await loader.load();
    });
    final key = GlobalKey();
    await tester.pumpWidget(RepaintBoundary(
      key: key,
      child: MaterialApp(
        debugShowCheckedModeBanner: false,
        theme: glassTheme(),
        home: const Scaffold(body: TechBackground(child: TechLoader())),
      ),
    ));
    await tester.runAsync(() => precacheImage(const AssetImage('assets/logo.png'), key.currentContext!));
    for (var i = 0; i < 32; i++) {
      await tester.pump(const Duration(milliseconds: 100));
      await tester.runAsync(() async {
        final boundary = key.currentContext!.findRenderObject()! as RenderRepaintBoundary;
        final image = await boundary.toImage();
        final data = await image.toByteData(format: ui.ImageByteFormat.png);
        File('frame_${i.toString().padLeft(2, '0')}.png').writeAsBytesSync(data!.buffer.asUint8List());
        image.dispose();
      });
    }
  });
}
