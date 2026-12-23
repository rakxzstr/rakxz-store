import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

const blue = Color(0xFF0875C9);
const navy = Color(0xFF12324A);
const bg = Color(0xFFF3F8FC);
const supabaseUrl = 'https://ngkfuwkycldpylgdpdis.supabase.co';
const supabaseKey = 'sb_publishable_Rt1sYChTip0MlAQfV2dWzQ_LbeeCMSH';
const apiUrl = 'https://rakxzstore.my.id/api/buyer-nokos-records';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Supabase.initialize(url: supabaseUrl, anonKey: supabaseKey);
  runApp(const CatatNokosApp());
}

class CatatNokosApp extends StatelessWidget {
  const CatatNokosApp({super.key});
  @override
  Widget build(BuildContext context) => MaterialApp(
    title: 'Catat Nokos',
    debugShowCheckedModeBanner: false,
    theme: ThemeData(
      useMaterial3: true,
      colorScheme: ColorScheme.fromSeed(seedColor: blue),
      scaffoldBackgroundColor: bg,
      appBarTheme: const AppBarTheme(
        backgroundColor: Colors.white, foregroundColor: navy,
        elevation: 0, surfaceTintColor: Colors.white,
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true, fillColor: const Color(0xFFF8FBFE),
        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(13),
          borderSide: const BorderSide(color: Color(0xFFDCE8F1))),
        enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(13),
          borderSide: const BorderSide(color: Color(0xFFDCE8F1))),
        focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(13),
          borderSide: const BorderSide(color: blue, width: 1.5)),
      ),
    ),
    home: const CatatNokosHome(),
  );
}

class NokosRecord {
  final String id, name, phone, status;
  const NokosRecord({required this.id, required this.name, required this.phone, required this.status});
  factory NokosRecord.fromJson(Map<String, dynamic> j) => NokosRecord(
    id: j['id'].toString(), name: (j['name'] ?? '').toString(),
    phone: (j['phone'] ?? '').toString(), status: (j['status'] ?? 'Tersedia').toString(),
  );
}

class CatatNokosHome extends StatefulWidget {
  const CatatNokosHome({super.key});
  @override
  State<CatatNokosHome> createState() => _CatatNokosHomeState();
}

class _CatatNokosHomeState extends State<CatatNokosHome> with WidgetsBindingObserver {
  final auth = Supabase.instance.client;
  final email = TextEditingController();
  final password = TextEditingController();
  final name = TextEditingController();
  final phone = TextEditingController();
  final search = TextEditingController();
  final ScrollController pageScroll = ScrollController();
  List<NokosRecord> records = [];
  final Map<String, Map<String, dynamic>> pending = {};
  bool loading = false, busy = false, obscure = true, editing = false;
  String? editingId, notice;
  bool noticeError = false;
  String status = 'Tersedia';

  User? get user => auth.auth.currentUser;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    if (user != null) loadRecords();
    auth.auth.onAuthStateChange.listen((event) {
      if (!mounted) return;
      if (event.session == null) {
        setState(() { records = []; notice = null; });
      } else {
        loadRecords();
      }
    });
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed && user != null) syncPending();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    email.dispose(); password.dispose(); name.dispose(); phone.dispose(); search.dispose();
    pageScroll.dispose();
    super.dispose();
  }

  void say(String text, {bool error = false}) {
    if (mounted) setState(() { notice = text; noticeError = error; });
  }

  Future<Map<String, dynamic>> api(String method, {Map<String, dynamic>? body}) async {
    final session = auth.auth.currentSession;
    if (session == null) throw Exception('Sesi login berakhir. Silakan login kembali.');
    final headers = {
      'Authorization': 'Bearer ' + session.accessToken,
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    };
    late http.Response response;
    final uri = Uri.parse(apiUrl);
    if (method == 'GET') {
      response = await http.get(uri, headers: headers);
    } else if (method == 'POST') {
      response = await http.post(uri, headers: headers, body: jsonEncode(body ?? {}));
    } else if (method == 'PATCH') {
      response = await http.patch(uri, headers: headers, body: jsonEncode(body ?? {}));
    } else {
      response = await http.delete(uri, headers: headers, body: jsonEncode(body ?? {}));
    }
    final decoded = jsonDecode(response.body.isEmpty ? '{}' : response.body);
    if (response.statusCode >= 200 && response.statusCode < 300 && decoded is Map<String, dynamic>) return decoded;
    throw Exception(decoded is Map ? (decoded['error'] ?? 'Permintaan gagal').toString() : 'Permintaan gagal.');
  }

  Future<void> login() async {
    if (email.text.trim().isEmpty || password.text.isEmpty) {
      say('Email dan password wajib diisi.', error: true); return;
    }
    if (!email.text.trim().contains('@')) {
      say('Gunakan email akun buyer untuk login melalui aplikasi.', error: true); return;
    }
    setState(() => busy = true);
    try {
      await auth.auth.signInWithPassword(email: email.text.trim(), password: password.text);
      password.clear();
      say('Login berhasil.');
      await loadRecords();
    } on AuthException catch (e) {
      say(e.message, error: true);
    } catch (e) {
      say(e.toString().replaceFirst('Exception: ', ''), error: true);
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> logout() async {
    // Cache per akun sengaja dipertahankan; hanya sesi aktif yang diakhiri.
    await auth.auth.signOut();
  }

  String get _recordsKey => 'catat_nokos_records_${user!.id}';
  String get _pendingKey => 'catat_nokos_pending_${user!.id}';

  Future<void> loadLocalData() async {
    if (user == null) return;
    final prefs = await SharedPreferences.getInstance();
    final rawRecords = prefs.getString(_recordsKey);
    final rawPending = prefs.getString(_pendingKey);
    if (rawRecords != null) {
      try {
        final list = jsonDecode(rawRecords) as List;
        records = list.whereType<Map>().map((e) =>
          NokosRecord.fromJson(Map<String, dynamic>.from(e))).toList();
      } catch (_) {}
    }
    pending.clear();
    if (rawPending != null) {
      try {
        final map = jsonDecode(rawPending) as Map;
        for (final entry in map.entries) {
          if (entry.value is Map) {
            pending[entry.key.toString()] = Map<String, dynamic>.from(entry.value as Map);
          }
        }
      } catch (_) {}
    }
    if (mounted) setState(() {});
  }

  Future<void> persistLocalData() async {
    if (user == null) return;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_recordsKey, jsonEncode(records.map((r) => {
      'id': r.id, 'name': r.name, 'phone': r.phone, 'status': r.status,
    }).toList()));
    await prefs.setString(_pendingKey, jsonEncode(pending));
  }

  NokosRecord _recordFromPayload(String id, Map<String, dynamic> p) =>
    NokosRecord(id: id, name: p['name'].toString(), phone: p['phone'].toString(),
      status: p['status'].toString());

  Future<void> syncPending() async {
    if (user == null || pending.isEmpty) return;
    final keys = pending.keys.toList();
    for (final oldId in keys) {
      final task = pending[oldId];
      if (task == null) continue;
      try {
        final action = task['action'];
        if (action == 'delete') {
          if (!oldId.startsWith('local-')) await api('DELETE', body: {'id': oldId});
          pending.remove(oldId);
        } else if (action == 'upsert') {
          final payload = Map<String, dynamic>.from(task['data'] as Map);
          if (oldId.startsWith('local-')) {
            final result = await api('POST', body: payload);
            final saved = NokosRecord.fromJson(Map<String, dynamic>.from(result['record']));
            records.removeWhere((r) => r.id == oldId);
            records.add(saved);
            pending.remove(oldId);
          } else {
            await api('PATCH', body: {'id': oldId, ...payload});
            pending.remove(oldId);
          }
        }
        await persistLocalData();
      } catch (_) {
        // Simpan antrean; lanjutkan saat internet tersedia lagi.
        break;
      }
    }
  }

  Future<void> loadRecords() async {
    if (auth.auth.currentSession == null) return;
    setState(() => loading = true);
    try {
      await loadLocalData();
      await syncPending();
      final data = await api('GET');
      final remote = (data['records'] as List? ?? [])
        .whereType<Map>().map((e) => NokosRecord.fromJson(Map<String, dynamic>.from(e))).toList();
      final remoteById = {for (final r in remote) r.id: r};
      for (final entry in pending.entries) {
        if (entry.value['action'] == 'delete') {
          remoteById.remove(entry.key);
        } else if (entry.value['action'] == 'upsert') {
          remoteById[entry.key] = _recordFromPayload(entry.key,
            Map<String, dynamic>.from(entry.value['data'] as Map));
        }
      }
      records = remoteById.values.toList();
      await persistLocalData();
      if (mounted) say(pending.isEmpty ? 'Data berhasil disinkronkan.' :
        'Data lokal tampil. ${pending.length} perubahan menunggu internet.');
    } catch (e) {
      if (records.isNotEmpty) {
        say('Mode offline aktif. Data lokal tetap tersedia. ${pending.length} perubahan menunggu sinkronisasi.');
      } else {
        say(e.toString().replaceFirst('Exception: ', ''), error: true);
      }
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> save() async {
    if (name.text.trim().isEmpty || phone.text.trim().isEmpty) {
      say('Nama dan nomor wajib diisi.', error: true); return;
    }
    setState(() => busy = true);
    try {
      final wasEditing = editingId != null;
      final id = editingId ?? 'local-${DateTime.now().microsecondsSinceEpoch}';
      final payload = {'name': name.text.trim(), 'phone': phone.text.trim(), 'status': status};
      records.removeWhere((r) => r.id == id);
      records.insert(0, _recordFromPayload(id, payload));
      pending[id] = {'action': 'upsert', 'data': payload};
      await persistLocalData();
      clearForm();
      await syncPending();
      say(pending.containsKey(id)
        ? 'Tersimpan di perangkat. Akan disinkronkan saat internet tersedia.'
        : (wasEditing ? 'Catatan berhasil diperbarui.' : 'Catatan berhasil ditambahkan.'));
    } catch (e) {
      say('Gagal menyimpan data lokal: ${e.toString()}', error: true);
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  void clearForm() {
    name.clear(); phone.clear();
    setState(() { editing = false; editingId = null; status = 'Tersedia'; });
  }

  void edit(NokosRecord r) {
    setState(() {
      editing = true;
      editingId = r.id;
      name.text = r.name;
      phone.text = r.phone;
      status = r.status;
      notice = 'Mode edit aktif. Ubah data lalu tekan SIMPAN PERUBAHAN.';
      noticeError = false;
    });
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || !pageScroll.hasClients) return;
      pageScroll.animateTo(0, duration: const Duration(milliseconds: 450), curve: Curves.easeInOutCubic);
    });
  }

  Future<void> toggle(NokosRecord r) async {
    final next = r.status == 'Tersedia' ? 'Terjual' : 'Tersedia';
    final payload = {'name': r.name, 'phone': r.phone, 'status': next};
    records[records.indexWhere((x) => x.id == r.id)] = _recordFromPayload(r.id, payload);
    pending[r.id] = {'action': 'upsert', 'data': payload};
    await persistLocalData();
    await syncPending();
    if (mounted) setState(() {});
    say(pending.containsKey(r.id) ? 'Status tersimpan offline dan menunggu sinkronisasi.' : 'Status berhasil diperbarui.');
  }

  Future<void> remove(NokosRecord r) async {
    final yes = await showDialog<bool>(context: context, builder: (context) => AlertDialog(
      title: const Text('Hapus catatan?'),
      content: Text('Catatan nomor ' + r.phone + ' akan dihapus.'),
      actions: [
        TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Batal')),
        FilledButton(onPressed: () => Navigator.pop(context, true), child: const Text('Hapus')),
      ],
    ));
    if (yes != true) return;
    try {
      records.removeWhere((x) => x.id == r.id);
      pending[r.id] = {'action': 'delete'};
      await persistLocalData();
      await syncPending();
      if (mounted) setState(() {});
      say(pending.containsKey(r.id) ? 'Penghapusan disimpan dan menunggu internet.' : 'Catatan berhasil dihapus.');
    } catch (e) { say('Gagal menyimpan perubahan: ${e.toString()}', error: true); }
  }

  List<NokosRecord> get filtered {
    final q = search.text.trim().toLowerCase();
    if (q.isEmpty) return records;
    return records.where((r) => r.name.toLowerCase().contains(q) || r.phone.toLowerCase().contains(q)).toList();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: const Row(children: [
        Icon(Icons.fact_check_rounded, color: blue, size: 27),
        SizedBox(width: 10),
        Text('Catat Nokos', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 19)),
      ]),
      actions: [
        if (user != null) IconButton(onPressed: loading ? null : loadRecords,
          tooltip: 'Muat ulang', icon: const Icon(Icons.refresh_rounded)),
        const SizedBox(width: 5),
      ],
    ),
    body: SafeArea(child: user == null ? loginView() : dashboard()),
  );

  Widget loginView() => Center(
    child: SingleChildScrollView(
      padding: const EdgeInsets.all(22),
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 460),
        child: panel(Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Container(width: 66, height: 66, alignment: Alignment.center,
            decoration: BoxDecoration(color: const Color(0xFFE5F3FD), borderRadius: BorderRadius.circular(20)),
            child: const Icon(Icons.lock_person_rounded, color: blue, size: 34)),
          const SizedBox(height: 20),
          const Text('Login akun buyer', style: TextStyle(fontSize: 22, fontWeight: FontWeight.w900, color: navy)),
          const SizedBox(height: 7),
          const Text('Masuk menggunakan email dan password akun RAKXZ STORE.',
            style: TextStyle(color: Color(0xFF718293), height: 1.5)),
          const SizedBox(height: 22),
          TextField(controller: email, keyboardType: TextInputType.emailAddress,
            textInputAction: TextInputAction.next,
            decoration: const InputDecoration(labelText: 'Email', prefixIcon: Icon(Icons.mail_outline_rounded))),
          const SizedBox(height: 13),
          TextField(controller: password, obscureText: obscure, onSubmitted: (_) => login(),
            decoration: InputDecoration(labelText: 'Password', prefixIcon: const Icon(Icons.lock_outline_rounded),
              suffixIcon: IconButton(onPressed: () => setState(() => obscure = !obscure),
                icon: Icon(obscure ? Icons.visibility_outlined : Icons.visibility_off_outlined)))),
          if (notice != null) noticeBox(),
          const SizedBox(height: 20),
          SizedBox(height: 52, child: FilledButton(onPressed: busy ? null : login,
            child: busy ? const SizedBox(width: 22, height: 22,
              child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
              : const Text('LOGIN', style: TextStyle(fontWeight: FontWeight.w900, letterSpacing: .5)))),
          const SizedBox(height: 13),
          const Text('Gunakan email akun buyer. Tidak ada OTP email.',
            textAlign: TextAlign.center, style: TextStyle(color: Color(0xFF8493A2), fontSize: 12)),
        ])),
      ),
    ),
  );

  Widget dashboard() {
    final available = records.where((r) => r.status == 'Tersedia').length;
    final sold = records.where((r) => r.status == 'Terjual').length;
    final shown = filtered;
    return RefreshIndicator(onRefresh: loadRecords, child: ListView(
      controller: pageScroll,
      padding: const EdgeInsets.fromLTRB(17, 18, 17, 32),
      children: [
        hero(),
        const SizedBox(height: 16),
        Row(children: [
          Expanded(child: statCard('Total', records.length, Icons.list_alt_rounded, const Color(0xFFEAF3FF))),
          const SizedBox(width: 9),
          Expanded(child: statCard('Tersedia', available, Icons.check_circle_outline_rounded, const Color(0xFFE8F7EF))),
          const SizedBox(width: 9),
          Expanded(child: statCard('Terjual', sold, Icons.shopping_bag_outlined, const Color(0xFFFFF1E8))),
        ]),
        const SizedBox(height: 17),
        panel(Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Text(editing ? 'Edit Catatan' : 'Tambah Catatan',
            style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w900, color: navy)),
          const SizedBox(height: 5),
          const Text('Masukkan nama, nomor, dan status NOKOS.',
            style: TextStyle(color: Color(0xFF718293), fontSize: 13)),
          const SizedBox(height: 17),
          TextField(controller: name, maxLength: 80,
            decoration: const InputDecoration(labelText: 'Nama / Keterangan', prefixIcon: Icon(Icons.person_outline_rounded), counterText: '')),
          const SizedBox(height: 12),
          TextField(controller: phone, maxLength: 30, keyboardType: TextInputType.phone,
            decoration: const InputDecoration(labelText: 'Nomor NOKOS', prefixIcon: Icon(Icons.phone_iphone_rounded), counterText: '')),
          const SizedBox(height: 12),
          DropdownButtonFormField<String>(value: status,
            decoration: const InputDecoration(labelText: 'Status', prefixIcon: Icon(Icons.flag_outlined)),
            items: const [
              DropdownMenuItem(value: 'Tersedia', child: Text('Tersedia')),
              DropdownMenuItem(value: 'Terjual', child: Text('Terjual')),
            ],
            onChanged: (v) => setState(() => status = v ?? 'Tersedia')),
          const SizedBox(height: 15),
          Row(children: [
            if (editing) ...[
              Expanded(child: OutlinedButton(onPressed: busy ? null : clearForm, child: const Text('BATAL'))),
              const SizedBox(width: 9),
            ],
            Expanded(flex: 2, child: SizedBox(height: 49,
              child: FilledButton.icon(onPressed: busy ? null : save,
                icon: Icon(editing ? Icons.save_rounded : Icons.add_rounded),
                label: Text(busy ? 'MENYIMPAN...' : editing ? 'SIMPAN PERUBAHAN' : 'SIMPAN CATATAN')))),
          ]),
          if (notice != null) noticeBox(),
        ])),
        const SizedBox(height: 17),
        panel(Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          const Text('Daftar NOKOS', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w900, color: navy)),
          const SizedBox(height: 5),
          Text(shown.length.toString() + ' catatan ditampilkan',
            style: const TextStyle(color: Color(0xFF718293), fontSize: 13)),
          const SizedBox(height: 14),
          TextField(controller: search, onChanged: (_) => setState(() {}),
            decoration: InputDecoration(hintText: 'Cari nama atau nomor...', prefixIcon: const Icon(Icons.search_rounded),
              suffixIcon: search.text.isEmpty ? null : IconButton(onPressed: () { search.clear(); setState(() {}); },
                icon: const Icon(Icons.close_rounded)))),
          const SizedBox(height: 12),
          if (loading && records.isEmpty)
            const Padding(padding: EdgeInsets.all(28), child: Center(child: CircularProgressIndicator()))
          else if (shown.isEmpty)
            Padding(padding: const EdgeInsets.symmetric(vertical: 30),
              child: Column(children: [
                Icon(Icons.inventory_2_outlined, size: 42, color: Colors.blueGrey.shade200),
                const SizedBox(height: 9),
                Text(search.text.isEmpty ? 'Belum ada catatan NOKOS.' : 'Catatan tidak ditemukan.',
                  style: const TextStyle(color: Color(0xFF8493A2))),
              ]))
          else ...shown.map(recordCard),
          const SizedBox(height: 6),
          OutlinedButton.icon(onPressed: loading ? null : loadRecords,
            icon: const Icon(Icons.refresh_rounded), label: const Text('MUAT ULANG DATA')),
        ])),
        const SizedBox(height: 14),
        OutlinedButton.icon(onPressed: logout, icon: const Icon(Icons.logout_rounded),
          label: const Text('KELUAR AKUN'),
          style: OutlinedButton.styleFrom(foregroundColor: const Color(0xFFB84242))),
        const SizedBox(height: 14),
        const Center(child: Text('Catat Nokos • Data lokal + sinkronisasi akun buyer',
          style: TextStyle(color: Color(0xFF9AA8B5), fontSize: 11))),
      ],
    ));
  }

  Widget hero() => Container(
    padding: const EdgeInsets.all(21),
    decoration: BoxDecoration(
      gradient: const LinearGradient(colors: [Color(0xFF0875C9), Color(0xFF07558A)],
        begin: Alignment.topLeft, end: Alignment.bottomRight),
      borderRadius: BorderRadius.circular(22),
      boxShadow: const [BoxShadow(color: Color(0x26045A91), blurRadius: 20, offset: Offset(0, 9))],
    ),
    child: Row(children: [
      Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        const Text('NOKOS MANAGEMENT', style: TextStyle(color: Color(0xFFD7EDFF),
          fontSize: 10, fontWeight: FontWeight.w900, letterSpacing: 1.5)),
        const SizedBox(height: 8),
        const Text('Catatan NOKOS', style: TextStyle(color: Colors.white, fontSize: 24, fontWeight: FontWeight.w900)),
        const SizedBox(height: 6),
        Text('Halo, ' + (user?.email ?? 'Buyer'), maxLines: 1, overflow: TextOverflow.ellipsis,
          style: const TextStyle(color: Color(0xFFE4F3FF), fontSize: 12)),
      ])),
      Container(width: 58, height: 58,
        decoration: BoxDecoration(color: Colors.white.withOpacity(.16), borderRadius: BorderRadius.circular(18)),
        child: const Icon(Icons.assignment_turned_in_rounded, color: Colors.white, size: 32)),
    ]),
  );

  Widget statCard(String title, int value, IconData icon, Color tint) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 14),
    decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(16),
      border: Border.all(color: const Color(0xFFE2EDF5))),
    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Container(width: 31, height: 31,
        decoration: BoxDecoration(color: tint, borderRadius: BorderRadius.circular(10)),
        child: Icon(icon, color: blue, size: 17)),
      const SizedBox(height: 10),
      Text(value.toString(), style: const TextStyle(fontSize: 23, fontWeight: FontWeight.w900, color: navy)),
      Text(title, maxLines: 1, overflow: TextOverflow.ellipsis,
        style: const TextStyle(fontSize: 10, color: Color(0xFF718293), fontWeight: FontWeight.w700)),
    ]),
  );

  Widget recordCard(NokosRecord r) => Container(
    margin: const EdgeInsets.only(bottom: 10), padding: const EdgeInsets.all(13),
    decoration: BoxDecoration(color: const Color(0xFFFAFCFE), borderRadius: BorderRadius.circular(14),
      border: Border.all(color: const Color(0xFFE6EEF5))),
    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Row(children: [
        Expanded(child: Text(r.name, style: const TextStyle(fontWeight: FontWeight.w900, color: navy, fontSize: 14))),
        Container(padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 5),
          decoration: BoxDecoration(color: r.status == 'Tersedia' ? const Color(0xFFE5F7ED) : const Color(0xFFFFF0E8),
            borderRadius: BorderRadius.circular(30)),
          child: Text(r.status, style: TextStyle(
            color: r.status == 'Tersedia' ? const Color(0xFF137847) : const Color(0xFFB85A25),
            fontSize: 10, fontWeight: FontWeight.w900))),
      ]),
      const SizedBox(height: 5),
      SelectableText(r.phone, style: const TextStyle(color: Color(0xFF607487), fontSize: 13)),
      const SizedBox(height: 10),
      Wrap(spacing: 7, runSpacing: 7, children: [
        smallAction('Edit', Icons.edit_outlined, () => edit(r)),
        smallAction(r.status == 'Tersedia' ? 'Tandai Terjual' : 'Tandai Tersedia',
          Icons.swap_horiz_rounded, () => toggle(r)),
        smallAction('Hapus', Icons.delete_outline_rounded, () => remove(r), danger: true),
      ]),
    ]),
  );

  Widget smallAction(String label, IconData icon, VoidCallback onTap, {bool danger = false}) =>
    OutlinedButton.icon(onPressed: onTap, icon: Icon(icon, size: 15),
      label: Text(label, style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700)),
      style: OutlinedButton.styleFrom(
        foregroundColor: danger ? const Color(0xFFBD3E3E) : blue,
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7), minimumSize: const Size(0, 34),
        side: BorderSide(color: danger ? const Color(0xFFF0D6D6) : const Color(0xFFD9E8F4)),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(9)),
      ));

  Widget panel(Widget child) => Container(
    padding: const EdgeInsets.all(17),
    decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(18),
      border: Border.all(color: const Color(0xFFE2EDF5)),
      boxShadow: const [BoxShadow(color: Color(0x08174B6B), blurRadius: 18, offset: Offset(0, 5))]),
    child: child,
  );

  Widget noticeBox() => Container(
    margin: const EdgeInsets.only(top: 13), padding: const EdgeInsets.all(11),
    decoration: BoxDecoration(color: noticeError ? const Color(0xFFFFF0F0) : const Color(0xFFEAF8F0),
      borderRadius: BorderRadius.circular(11)),
    child: Text(notice!, style: TextStyle(
      color: noticeError ? const Color(0xFFB53D3D) : const Color(0xFF187747),
      fontSize: 12, fontWeight: FontWeight.w700)),
  );
}
