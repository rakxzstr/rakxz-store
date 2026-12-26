import 'dart:async';
import 'dart:convert';
import 'dart:math';

import 'package:http/http.dart' as http;

const siteUrl = 'https://rakxzstore.my.id';

class ApiException implements Exception {
  ApiException(this.message, {this.status = 0, this.uncertain = false});
  final String message;
  final int status;

  /// true = hasil transaksi tidak diketahui (koneksi putus / server error).
  final bool uncertain;

  @override
  String toString() => message;
}

/// Semua permintaan ke backend website. `client`, `token`, dan `onUnauthorized`
/// diisi dari main.dart, dan diganti tiruan saat pengujian.
class Api {
  static http.Client client = http.Client();
  static Future<String?> Function() token = () async => null;
  static Future<void> Function() onUnauthorized = () async {};

  static Future<Map<String, dynamic>> get(String path, [Map<String, String>? query]) =>
      _send('GET', path, query: query);

  static Future<Map<String, dynamic>> post(String path, Map<String, dynamic> body) =>
      _send('POST', path, body: body);

  static Future<Map<String, dynamic>> _send(
    String method,
    String path, {
    Map<String, String>? query,
    Map<String, dynamic>? body,
  }) async {
    final access = await token();
    final uri = Uri.parse('$siteUrl/api/$path').replace(queryParameters: query);
    final headers = <String, String>{
      if (access != null) 'Authorization': 'Bearer $access',
      if (body != null) 'Content-Type': 'application/json',
    };
    final writing = method == 'POST';
    const limit = Duration(seconds: 35);
    final http.Response response;
    try {
      response = writing
          ? await client.post(uri, headers: headers, body: jsonEncode(body)).timeout(limit)
          : await client.get(uri, headers: headers).timeout(limit);
    } catch (_) {
      throw ApiException('Koneksi ke server gagal. Periksa internet Anda.', uncertain: writing);
    }

    Map<String, dynamic>? data;
    try {
      final decoded = jsonDecode(utf8.decode(response.bodyBytes));
      if (decoded is Map<String, dynamic>) data = decoded;
    } catch (_) {}

    if (response.statusCode == 401) {
      await onUnauthorized();
      throw ApiException('Sesi login berakhir. Silakan login lagi.', status: 401);
    }
    final ok = response.statusCode >= 200 && response.statusCode < 300;
    if (!ok || data == null || data['ok'] == false) {
      throw ApiException(
        data?['error']?.toString() ?? 'Server bermasalah (${response.statusCode}).',
        status: response.statusCode,
        uncertain: writing && (data == null || response.statusCode >= 500),
      );
    }
    return data;
  }
}

/// Pesan untuk transaksi yang gagal. Jangan sampai pembeli membayar dua kali.
String payError(Object error) {
  if (error is ApiException && error.uncertain) {
    return '${error.message} Cek Riwayat dan saldo dulu sebelum mencoba lagi.';
  }
  return error.toString();
}

final _random = Random.secure();

/// RKZ- diikuti 10 angka, sama seperti di website.
String newOrderId() => 'RKZ-${List.generate(10, (_) => _random.nextInt(10)).join()}';

String newUuid() {
  final bytes = List<int>.generate(16, (_) => _random.nextInt(256));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  final hex = bytes.map((b) => b.toRadixString(16).padLeft(2, '0')).join();
  return '${hex.substring(0, 8)}-${hex.substring(8, 12)}-${hex.substring(12, 16)}-'
      '${hex.substring(16, 20)}-${hex.substring(20)}';
}

int asInt(Object? value) => num.tryParse('${value ?? ''}')?.toInt() ?? 0;

String rupiah(Object? value) {
  final number = asInt(value);
  final digits = number.abs().toString();
  final out = StringBuffer(number < 0 ? '-Rp' : 'Rp');
  for (var i = 0; i < digits.length; i++) {
    if (i > 0 && (digits.length - i) % 3 == 0) out.write('.');
    out.write(digits[i]);
  }
  return out.toString();
}

String dateText(Object? value) {
  final date = DateTime.tryParse('${value ?? ''}')?.toLocal();
  if (date == null) return '-';
  String two(int n) => n.toString().padLeft(2, '0');
  return '${two(date.day)}/${two(date.month)}/${date.year} ${two(date.hour)}:${two(date.minute)}';
}

List<Map<String, dynamic>> asList(Object? value) =>
    value is List ? value.whereType<Map<String, dynamic>>().toList() : [];
