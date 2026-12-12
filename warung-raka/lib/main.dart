import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:intl/intl.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:crypto/crypto.dart';

const ink = Color(0xFF202020);
const yellow = Color(0xFFFFD43B);
const cream = Color(0xFFFFF8E8);
const green = Color(0xFF239B62);
const red = Color(0xFFD94B43);
final money = NumberFormat.currency(locale: 'id_ID', symbol: 'Rp ', decimalDigits: 0);
final dates = DateFormat('dd MMM yyyy', 'id_ID');

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await initializeDateFormatting('id_ID', null);
  runApp(const WarungRakaApp());
}

class WarungRakaApp extends StatelessWidget {
  const WarungRakaApp({super.key});
  @override
  Widget build(BuildContext context) => MaterialApp(
    debugShowCheckedModeBanner: false,
    title: 'Warung Raka',
    theme: ThemeData(
      useMaterial3: true,
      scaffoldBackgroundColor: cream,
      colorScheme: ColorScheme.fromSeed(seedColor: yellow, brightness: Brightness.light),
      appBarTheme: const AppBarTheme(backgroundColor: cream, foregroundColor: ink, elevation: 0),
      inputDecorationTheme: InputDecorationTheme(
        filled: true, fillColor: Colors.white,
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none),
      ),
    ),
    home: const LoginPage(),
  );
}

class LoginPage extends StatefulWidget {
  const LoginPage({super.key});
  @override State<LoginPage> createState() => _LoginPageState();
}
class _LoginPageState extends State<LoginPage> {
  final user = TextEditingController();
  final pass = TextEditingController();
  bool hide = true, busy = false;
  String? error;

  Future<void> login() async {
    final username = user.text.trim().toLowerCase();
    final password = pass.text;
    if (username.isEmpty || password.isEmpty) {
      setState(() => error = 'Masukkan username dan password.');
      return;
    }
    setState(() { busy = true; error = null; });
    bool valid = username == 'warungraka' && password == 'warungraka_2159';
    if (!valid) {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString('wr_accounts');
      if (raw != null) {
        try {
          final accounts = Map<String, dynamic>.from(jsonDecode(raw));
          valid = accounts[username] == sha256.convert(utf8.encode(password)).toString();
        } catch (_) { valid = false; }
      }
    }
    if (!mounted) return;
    setState(() => busy = false);
    if (valid) {
      Navigator.pushReplacement(context, MaterialPageRoute(builder: (_) => HomePage(username: username)));
    } else {
      setState(() => error = 'Username atau password tidak sesuai.');
    }
  }

  @override
  void dispose() { user.dispose(); pass.dispose(); super.dispose(); }

  @override
  Widget build(BuildContext context) => Scaffold(
    body: SafeArea(child: Center(child: SingleChildScrollView(padding: const EdgeInsets.all(24), child: Column(
      children: [
        Container(width: 116, height: 116, decoration: BoxDecoration(color: yellow, borderRadius: BorderRadius.circular(30), border: Border.all(color: ink, width: 3)), child: ClipRRect(borderRadius: BorderRadius.circular(26), child: Image.asset('assets/warung-raka-icon.png', fit: BoxFit.cover))),
        const SizedBox(height: 18),
        const Text('WARUNG RAKA', style: TextStyle(fontSize: 30, fontWeight: FontWeight.w900, letterSpacing: 1)),
        const Text('Catat • Kelola • Berkembang', style: TextStyle(color: Colors.black54)),
        const SizedBox(height: 34),
        Card(color: Colors.white, child: Padding(padding: const EdgeInsets.all(20), child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          const Text('Masuk ke Akun Anda', style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold)),
          const SizedBox(height: 18),
          TextField(controller: user, textInputAction: TextInputAction.next, decoration: const InputDecoration(labelText: 'Username', prefixIcon: Icon(Icons.person_outline))),
          const SizedBox(height: 12),
          TextField(controller: pass, obscureText: hide, onSubmitted: (_) => login(), decoration: InputDecoration(labelText: 'Password', prefixIcon: const Icon(Icons.lock_outline), suffixIcon: IconButton(icon: Icon(hide ? Icons.visibility : Icons.visibility_off), onPressed: () => setState(() => hide = !hide)))),
          if (error != null) Padding(padding: const EdgeInsets.only(top: 10), child: Text(error!, style: const TextStyle(color: red))),
          const SizedBox(height: 18),
          FilledButton(onPressed: busy ? null : login, style: FilledButton.styleFrom(backgroundColor: yellow, foregroundColor: ink, padding: const EdgeInsets.all(16)), child: busy ? const SizedBox(width:20,height:20,child:CircularProgressIndicator(strokeWidth:2)) : const Text('MASUK', style: TextStyle(fontWeight: FontWeight.w900))),
          const SizedBox(height: 8),
          TextButton(onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const RegisterPage())), child: const Text('Belum punya akun? Daftar akun')),
        ]))),
        const SizedBox(height: 18),
        const Text('Akun dan data tersimpan di perangkat ini', style: TextStyle(color: Colors.black54, fontSize: 12)),
      ],
    )))),
  );
}

class RegisterPage extends StatefulWidget {
  const RegisterPage({super.key});
  @override State<RegisterPage> createState() => _RegisterPageState();
}
class _RegisterPageState extends State<RegisterPage> {
  final username = TextEditingController(), password = TextEditingController(), confirm = TextEditingController();
  bool hidePassword = true, hideConfirm = true, busy = false;
  String? error;

  Future<void> register() async {
    final name = username.text.trim().toLowerCase();
    final pw = password.text;
    if (!RegExp(r'^[a-z0-9_]{3,20}$').hasMatch(name)) {
      setState(() => error = 'Username 3–20 karakter: huruf kecil, angka, atau garis bawah.');
      return;
    }
    if (pw.length < 6) { setState(() => error = 'Password minimal 6 karakter.'); return; }
    if (pw != confirm.text) { setState(() => error = 'Konfirmasi password tidak sama.'); return; }
    if (name == 'warungraka') { setState(() => error = 'Username tersebut sudah digunakan.'); return; }

    setState(() { busy = true; error = null; });
    final prefs = await SharedPreferences.getInstance();
    Map<String, dynamic> accounts = {};
    final raw = prefs.getString('wr_accounts');
    if (raw != null) {
      try { accounts = Map<String, dynamic>.from(jsonDecode(raw)); } catch (_) {}
    }
    if (accounts.containsKey(name)) {
      if (mounted) setState(() { busy = false; error = 'Username sudah terdaftar.'; });
      return;
    }
    accounts[name] = sha256.convert(utf8.encode(pw)).toString();
    await prefs.setString('wr_accounts', jsonEncode(accounts));
    if (!mounted) return;
    setState(() => busy = false);
    ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Akun berhasil dibuat. Silakan masuk.')));
    Navigator.pop(context);
  }

  @override
  void dispose() { username.dispose(); password.dispose(); confirm.dispose(); super.dispose(); }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Daftar Akun', style: TextStyle(fontWeight: FontWeight.w900))),
    body: SafeArea(child: ListView(padding: const EdgeInsets.all(24), children: [
      const Icon(Icons.person_add_alt_1_rounded, size: 64, color: green),
      const SizedBox(height: 12),
      const Text('Buat akun Warung Raka', textAlign: TextAlign.center, style: TextStyle(fontSize: 22, fontWeight: FontWeight.w900)),
      const SizedBox(height: 22),
      TextField(controller: username, autocorrect: false, decoration: const InputDecoration(labelText: 'Username', prefixIcon: Icon(Icons.person_outline), helperText: '3–20 karakter, huruf kecil, angka, atau _')),
      const SizedBox(height: 14),
      TextField(controller: password, obscureText: hidePassword, decoration: InputDecoration(labelText: 'Password', prefixIcon: const Icon(Icons.lock_outline), suffixIcon: IconButton(onPressed: () => setState(() => hidePassword = !hidePassword), icon: Icon(hidePassword ? Icons.visibility : Icons.visibility_off)))),
      const SizedBox(height: 14),
      TextField(controller: confirm, obscureText: hideConfirm, onSubmitted: (_) => register(), decoration: InputDecoration(labelText: 'Konfirmasi Password', prefixIcon: const Icon(Icons.lock_reset), suffixIcon: IconButton(onPressed: () => setState(() => hideConfirm = !hideConfirm), icon: Icon(hideConfirm ? Icons.visibility : Icons.visibility_off)))),
      if (error != null) Padding(padding: const EdgeInsets.only(top: 12), child: Text(error!, style: const TextStyle(color: red))),
      const SizedBox(height: 22),
      FilledButton(onPressed: busy ? null : register, style: FilledButton.styleFrom(backgroundColor: yellow, foregroundColor: ink, padding: const EdgeInsets.all(16)), child: busy ? const CircularProgressIndicator() : const Text('BUAT AKUN', style: TextStyle(fontWeight: FontWeight.w900))),
      const SizedBox(height: 12),
      const Text('Akun disimpan hanya di perangkat ini. Menghapus data aplikasi dapat menghapus akun.', textAlign: TextAlign.center, style: TextStyle(color: Colors.black54, fontSize: 12)),
    ])),
  );
}

class Tx {
  final String id, type, note, method, status, product;
  final int amount, qty;
  final DateTime date;
  Tx({required this.id, required this.type, required this.note, required this.method, required this.status, required this.product, required this.amount, required this.qty, required this.date});
  Map<String,dynamic> toJson() => {'id':id,'type':type,'note':note,'method':method,'status':status,'product':product,'amount':amount,'qty':qty,'date':date.toIso8601String()};
  factory Tx.fromJson(Map<String,dynamic> j) => Tx(id:j['id'],type:j['type'],note:j['note']??'',method:j['method']??'-',status:j['status']??'Lunas',product:j['product']??'',amount:j['amount'],qty:j['qty']??1,date:DateTime.parse(j['date']));
}

class HomePage extends StatefulWidget {
  final String username;
  const HomePage({super.key, required this.username});
  @override State<HomePage> createState() => _HomePageState();
}
class _HomePageState extends State<HomePage> {
  int tab = 0;
  List<Tx> items = [];
  bool loading = true;
  @override void initState() { super.initState(); load(); }
  Future<void> load() async {
    final p = await SharedPreferences.getInstance();
    final raw = p.getString('wr_transactions_${widget.username}') ?? (widget.username == 'warungraka' ? p.getString('wr_transactions') : null);
    if (raw != null) {
      try { items = (jsonDecode(raw) as List).map((e) => Tx.fromJson(Map<String,dynamic>.from(e))).toList(); } catch (_) { items = []; }
    }
    if (mounted) setState(() => loading = false);
  }
  Future<void> save() async {
    final p = await SharedPreferences.getInstance();
    final encoded = jsonEncode(items.map((e) => e.toJson()).toList());
    await p.setString('wr_transactions_${widget.username}', encoded);
    if (widget.username == 'warungraka') await p.setString('wr_transactions', encoded);
    if (mounted) setState(() {});
  }
  int get income => items.where((e) => e.type != 'expense' && e.status == 'Lunas').fold(0,(s,e)=>s+e.amount);
  int get expenses => items.where((e) => e.type == 'expense' && e.status == 'Lunas').fold(0,(s,e)=>s+e.amount);
  int get balance => income - expenses;
  int get salesCount => items.where((e)=>e.type=='sale').fold(0,(s,e)=>s+e.qty);
  Future<void> addTx(String type, int amount, String note, String method, String status, String product, int qty, DateTime date) async {
    items.insert(0, Tx(id:DateTime.now().microsecondsSinceEpoch.toString(),type:type,amount:amount,note:note,method:method,status:status,product:product,qty:qty,date:date));
    await save();
  }
  Future<void> deleteTx(Tx tx) async {
    setState(() => items.removeWhere((e)=>e.id==tx.id));
    await save();
  }
  Future<void> reset() async {
    final ok = await showDialog<bool>(context: context,builder: (c)=>AlertDialog(title: const Text('Reset seluruh data?'),content: const Text('Semua riwayat transaksi di perangkat ini akan dihapus. Tindakan ini tidak dapat dibatalkan.'),actions:[TextButton(onPressed:()=>Navigator.pop(c,false),child:const Text('Batal')),FilledButton(onPressed:()=>Navigator.pop(c,true),style:FilledButton.styleFrom(backgroundColor:red),child:const Text('Hapus semua'))]));
    if (ok == true) { items.clear(); await save(); }
  }
  @override Widget build(BuildContext context) {
    final pages = [
      dashboard(), history(),
      products(),
      reports(),
    ];
    return Scaffold(
      appBar: AppBar(title: Row(children:[Container(padding:const EdgeInsets.all(7),decoration:BoxDecoration(color:yellow,borderRadius:BorderRadius.circular(10)),child:const Icon(Icons.storefront,color:ink)),const SizedBox(width:10),const Text('Warung Raka',style:TextStyle(fontWeight:FontWeight.w900))]), actions:[IconButton(onPressed:()=>setState(()=>tab=3),icon:const Icon(Icons.bar_chart))]),
      body: loading ? const Center(child:CircularProgressIndicator()) : IndexedStack(index:tab,children:pages),
      floatingActionButton: tab==0 || tab==1 || tab==2 ? FloatingActionButton.extended(onPressed:openAdd,backgroundColor:yellow,foregroundColor:ink,icon:const Icon(Icons.add),label:const Text('Tambah transaksi',style:TextStyle(fontWeight:FontWeight.bold))) : null,
      bottomNavigationBar: NavigationBar(selectedIndex:tab,onDestinationSelected:(v)=>setState(()=>tab=v), destinations:const [
        NavigationDestination(icon:Icon(Icons.home_outlined),selectedIcon:Icon(Icons.home),label:'Beranda'),
        NavigationDestination(icon:Icon(Icons.receipt_long_outlined),selectedIcon:Icon(Icons.receipt_long),label:'Riwayat'),
        NavigationDestination(icon:Icon(Icons.inventory_2_outlined),selectedIcon:Icon(Icons.inventory_2),label:'Produk'),
        NavigationDestination(icon:Icon(Icons.analytics_outlined),selectedIcon:Icon(Icons.analytics),label:'Laporan'),
      ]),
    );
  }
  Widget dashboard() {
    final today = DateTime.now();
    final todays = items.where((e)=>e.date.year==today.year&&e.date.month==today.month&&e.date.day==today.day).toList();
    final todayIn = todays.where((e)=>e.type!='expense'&&e.status=='Lunas').fold(0,(s,e)=>s+e.amount);
    final todayOut = todays.where((e)=>e.type=='expense'&&e.status=='Lunas').fold(0,(s,e)=>s+e.amount);
    return ListView(padding:const EdgeInsets.fromLTRB(16,8,16,90),children:[
      Container(padding:const EdgeInsets.all(22),decoration:BoxDecoration(color:yellow,borderRadius:BorderRadius.circular(24),border:Border.all(color:ink,width:1.5)),child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[const Text('TOTAL SALDO',style:TextStyle(fontWeight:FontWeight.bold)),const SizedBox(height:8),Text(money.format(balance),style:const TextStyle(fontSize:32,fontWeight:FontWeight.w900)),const SizedBox(height:4),const Text('Berdasarkan transaksi berstatus Lunas') ])),
      const SizedBox(height:16),
      Row(children:[Expanded(child:statCard('Pendapatan',money.format(income),green,Icons.trending_up)),const SizedBox(width:10),Expanded(child:statCard('Pengeluaran',money.format(expenses),red,Icons.trending_down))]),
      const SizedBox(height:10),
      Row(children:[Expanded(child:statCard('Produk terjual','$salesCount item',Colors.deepPurple,Icons.inventory_2)),const SizedBox(width:10),Expanded(child:statCard('Transaksi','${items.length}',Colors.blue,Icons.receipt_long))]),
      const SizedBox(height:22),
      const Text('Ringkasan Hari Ini',style:TextStyle(fontSize:19,fontWeight:FontWeight.w900)),
      const SizedBox(height:10),
      Row(children:[Expanded(child:smallSummary('Pemasukan',todayIn,green)),const SizedBox(width:10),Expanded(child:smallSummary('Pengeluaran',todayOut,red))]),
      const SizedBox(height:22),
      const Text('Menu Utama',style:TextStyle(fontSize:19,fontWeight:FontWeight.w900)),
      const SizedBox(height:10),
      GridView.count(shrinkWrap:true,physics:const NeverScrollableScrollPhysics(),crossAxisCount:2,childAspectRatio:2.3,crossAxisSpacing:10,mainAxisSpacing:10,children:[
        menuButton('Tambah Pendapatan',Icons.add_circle,green,()=>openAdd(initial:'income')),
        menuButton('Tambah Pengeluaran',Icons.remove_circle,red,()=>openAdd(initial:'expense')),
        menuButton('Produk Terjual',Icons.shopping_bag,Colors.deepPurple,()=>openAdd(initial:'sale')),
        menuButton('Reset Data',Icons.restart_alt,Colors.blue,reset),
      ]),
      const SizedBox(height:20),
      Row(mainAxisAlignment:MainAxisAlignment.spaceBetween,children:[const Text('Transaksi Terbaru',style:TextStyle(fontSize:19,fontWeight:FontWeight.w900)),TextButton(onPressed:()=>setState(()=>tab=1),child:const Text('Lihat semua'))]),
      if(items.isEmpty) emptyState('Belum ada transaksi') else ...items.take(4).map(txTile),
    ]);
  }
  Widget statCard(String title,String value,Color color,IconData icon)=>Container(padding:const EdgeInsets.all(14),decoration:BoxDecoration(color:Colors.white,borderRadius:BorderRadius.circular(18)),child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[Icon(icon,color:color),const SizedBox(height:8),Text(title,style:const TextStyle(color:Colors.black54)),Text(value,style:const TextStyle(fontWeight:FontWeight.w900,fontSize:16),maxLines:1,overflow:TextOverflow.ellipsis)]));
  Widget smallSummary(String title,int amount,Color color)=>Container(padding:const EdgeInsets.all(15),decoration:BoxDecoration(color:Colors.white,borderRadius:BorderRadius.circular(16)),child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[Text(title,style:const TextStyle(color:Colors.black54)),const SizedBox(height:6),Text(money.format(amount),style:TextStyle(color:color,fontWeight:FontWeight.w900))]));
  Widget menuButton(String title,IconData icon,Color color,VoidCallback onTap)=>Material(color:Colors.white,borderRadius:BorderRadius.circular(16),child:InkWell(borderRadius:BorderRadius.circular(16),onTap:onTap,child:Padding(padding:const EdgeInsets.all(12),child:Row(children:[Icon(icon,color:color),const SizedBox(width:8),Expanded(child:Text(title,style:const TextStyle(fontWeight:FontWeight.bold),maxLines:2))]))));
  Widget history()=>HistoryView(items:items,onDelete:deleteTx,onAdd:openAdd);
  Widget products() {
    final sales = items.where((e)=>e.type=='sale').toList();
    if(sales.isEmpty) return emptyState('Belum ada produk terjual');
    return ListView(padding:const EdgeInsets.fromLTRB(16,8,16,90),children:[const Text('Daftar Penjualan Produk',style:TextStyle(fontSize:20,fontWeight:FontWeight.w900)),const SizedBox(height:12),...sales.map((e)=>txTile(e))]);
  }
  Widget reports() {
    final now=DateTime.now();
    final months=items.where((e)=>e.date.year==now.year&&e.date.month==now.month).toList();
    final mi=months.where((e)=>e.type!='expense'&&e.status=='Lunas').fold(0,(s,e)=>s+e.amount);
    final mo=months.where((e)=>e.type=='expense'&&e.status=='Lunas').fold(0,(s,e)=>s+e.amount);
    final pending=items.where((e)=>e.status!='Lunas').fold(0,(s,e)=>s+e.amount);
    return ListView(padding:const EdgeInsets.all(16),children:[
      Text('Laporan ${DateFormat('MMMM yyyy','id_ID').format(now)}',style:const TextStyle(fontSize:20,fontWeight:FontWeight.w900)),
      const SizedBox(height:14),
      statCard('Total pemasukan bulan ini',money.format(mi),green,Icons.trending_up),
      const SizedBox(height:10),statCard('Total pengeluaran bulan ini',money.format(mo),red,Icons.trending_down),
      const SizedBox(height:10),statCard('Selisih bulan ini',money.format(mi-mo),Colors.blue,Icons.account_balance_wallet),
      const SizedBox(height:10),statCard('Transaksi belum lunas',money.format(pending),Colors.orange,Icons.pending_actions),
      const SizedBox(height:22),
      const Text('Ringkasan tahunan',style:TextStyle(fontWeight:FontWeight.w900,fontSize:18)),
      const SizedBox(height:10),
      ...List.generate(12,(i){final m=items.where((e)=>e.date.year==now.year&&e.date.month==i+1);final a=m.where((e)=>e.type!='expense'&&e.status=='Lunas').fold(0,(s,e)=>s+e.amount);final b=m.where((e)=>e.type=='expense'&&e.status=='Lunas').fold(0,(s,e)=>s+e.amount);return ListTile(contentPadding:const EdgeInsets.symmetric(horizontal:12),tileColor:Colors.white,title:Text(DateFormat('MMMM','id_ID').format(DateTime(now.year,i+1))),subtitle:Text('Masuk ${money.format(a)} • Keluar ${money.format(b)}'),trailing:Text(money.format(a-b),style:const TextStyle(fontWeight:FontWeight.bold)));}),
      const SizedBox(height:18),
      const Text('Pengaturan',style:TextStyle(fontSize:18,fontWeight:FontWeight.w900)),
      ListTile(tileColor:Colors.white,leading:const Icon(Icons.delete_forever,color:red),title:const Text('Reset seluruh data'),onTap:reset),
      ListTile(tileColor:Colors.white,leading:const Icon(Icons.info_outline),title:const Text('Tentang Warung Raka'),subtitle:const Text('Versi 1.0.1 • Data lokal di perangkat')),
    ]);
  }
  Widget txTile(Tx e) {
    final isOut=e.type=='expense';
    final color=isOut?red:(e.type=='sale'?Colors.deepPurple:green);
    final label=isOut?'Pengeluaran':(e.type=='sale'?'Penjualan':'Pendapatan');
    return Card(color:Colors.white,child:ListTile(leading:CircleAvatar(backgroundColor:color.withOpacity(.12),child:Icon(isOut?Icons.south:(e.type=='sale'?Icons.shopping_bag:Icons.north),color:color)),title:Text(e.note.isEmpty?label:e.note,style:const TextStyle(fontWeight:FontWeight.bold)),subtitle:Text('${dates.format(e.date)} • ${e.method} • ${e.status}${e.type=='sale'?' • ${e.product} x${e.qty}':''}'),trailing:PopupMenuButton<String>(onSelected:(v){if(v=='delete')deleteTx(e);},itemBuilder:(_)=>const [PopupMenuItem(value:'delete',child:Text('Hapus'))],child:Column(mainAxisAlignment:MainAxisAlignment.center,crossAxisAlignment:CrossAxisAlignment.end,children:[Text('${isOut?'-':'+'}${money.format(e.amount)}',style:TextStyle(color:color,fontWeight:FontWeight.w900)),Text(e.status,style:const TextStyle(fontSize:11,color:Colors.black54))]))));
  }
  Widget emptyState(String text)=>Center(child:Padding(padding:const EdgeInsets.all(30),child:Column(mainAxisSize:MainAxisSize.min,children:[const Icon(Icons.inbox_outlined,size:54,color:Colors.black26),const SizedBox(height:10),Text(text,style:const TextStyle(color:Colors.black54))])));
  Future<void> openAdd({String? initial}) async {
    final result=await Navigator.push<TxDraft>(context,MaterialPageRoute(builder:(_)=>AddTransactionPage(initial:initial)));
    if(result!=null) await addTx(result.type,result.amount,result.note,result.method,result.status,result.product,result.qty,result.date);
  }
}

class TxDraft {
  final String type,note,method,status,product;
  final int amount,qty;
  final DateTime date;
  TxDraft(this.type,this.amount,this.note,this.method,this.status,this.product,this.qty,this.date);
}
class AddTransactionPage extends StatefulWidget {
  final String? initial;
  const AddTransactionPage({super.key,this.initial});
  @override State<AddTransactionPage> createState()=>_AddTransactionPageState();
}
class _AddTransactionPageState extends State<AddTransactionPage> {
  final amount=TextEditingController(), note=TextEditingController(), product=TextEditingController();
  String type='income',method='DANA',status='Lunas';
  int qty=1;
  DateTime date=DateTime.now();
  @override void initState(){super.initState();type=widget.initial??'income';}
  @override void dispose(){amount.dispose();note.dispose();product.dispose();super.dispose();}
  String get title=>type=='expense'?'Tambah Pengeluaran':(type=='sale'?'Produk Terjual':'Tambah Pendapatan');
  @override Widget build(BuildContext context)=>Scaffold(appBar:AppBar(title:Text(title,style:const TextStyle(fontWeight:FontWeight.w900))),body:ListView(padding:const EdgeInsets.all(16),children:[
    const Text('Jenis Transaksi',style:TextStyle(fontWeight:FontWeight.bold)),
    const SizedBox(height:8),
    SegmentedButton<String>(segments:const [ButtonSegment(value:'income',label:Text('Masuk'),icon:Icon(Icons.add)),ButtonSegment(value:'expense',label:Text('Keluar'),icon:Icon(Icons.remove)),ButtonSegment(value:'sale',label:Text('Produk'),icon:Icon(Icons.shopping_bag))],selected:{type},onSelectionChanged:(s)=>setState(()=>type=s.first)),
    const SizedBox(height:18),
    TextField(controller:amount,keyboardType:TextInputType.number,decoration:const InputDecoration(labelText:'Nominal (Rp)',prefixIcon:Icon(Icons.payments))),
    if(type=='sale') ...[
      const SizedBox(height:12),TextField(controller:product,decoration:const InputDecoration(labelText:'Nama produk',prefixIcon:Icon(Icons.inventory_2))),
      const SizedBox(height:12),Row(children:[const Text('Jumlah item'),const Spacer(),IconButton(onPressed:()=>setState(()=>qty=qty>1?qty-1:1),icon:const Icon(Icons.remove_circle_outline)),Text('$qty',style:const TextStyle(fontWeight:FontWeight.bold)),IconButton(onPressed:()=>setState(()=>qty++),icon:const Icon(Icons.add_circle_outline))]),
    ],
    const SizedBox(height:12),TextField(controller:note,decoration:const InputDecoration(labelText:'Keterangan (opsional)',prefixIcon:Icon(Icons.notes))),
    const SizedBox(height:18),const Text('Metode pembayaran',style:TextStyle(fontWeight:FontWeight.bold)),
    const SizedBox(height:8),Wrap(spacing:8,children:['DANA','QRIS','GoPay','Tunai','Transfer','Lainnya'].map((m)=>ChoiceChip(label:Text(m),selected:method==m,onSelected:(_)=>setState(()=>method=m))).toList()),
    const SizedBox(height:18),const Text('Status transaksi',style:TextStyle(fontWeight:FontWeight.bold)),
    const SizedBox(height:8),Wrap(spacing:8,children:['Lunas','DP','Proses'].map((s)=>ChoiceChip(label:Text(s),selected:status==s,onSelected:(_)=>setState(()=>status=s))).toList()),
    const SizedBox(height:18),ListTile(contentPadding:EdgeInsets.zero,leading:const Icon(Icons.calendar_month),title:const Text('Tanggal transaksi'),subtitle:Text(dates.format(date)),trailing:const Icon(Icons.edit_calendar),onTap:()async{final d=await showDatePicker(context:context,initialDate:date,firstDate:DateTime(2020),lastDate:DateTime(2100));if(d!=null)setState(()=>date=d);}),
    const SizedBox(height:22),FilledButton(onPressed:save,style:FilledButton.styleFrom(backgroundColor:yellow,foregroundColor:ink,padding:const EdgeInsets.all(16)),child:const Text('SIMPAN DATA',style:TextStyle(fontWeight:FontWeight.w900))),
  ]));
  void save(){
    final n=int.tryParse(amount.text.replaceAll(RegExp(r'[^0-9]'),''))??0;
    if(n<=0){ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content:Text('Masukkan nominal yang valid.')));return;}
    if(type=='sale'&&product.text.trim().isEmpty){ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content:Text('Nama produk harus diisi.')));return;}
    Navigator.pop(context,TxDraft(type,n,note.text.trim(),method,status,product.text.trim(),qty,date));
  }
}

class HistoryView extends StatefulWidget {
  final List<Tx> items;
  final Future<void> Function(Tx) onDelete;
  final Future<void> Function({String? initial}) onAdd;
  const HistoryView({super.key,required this.items,required this.onDelete,required this.onAdd});
  @override State<HistoryView> createState()=>_HistoryViewState();
}
class _HistoryViewState extends State<HistoryView> {
  String filter = 'Semua';

  @override
  Widget build(BuildContext context) {
    final filtered = widget.items.where((e) {
      if (filter == 'Semua') return true;
      if (filter == 'Pendapatan') return e.type == 'income';
      if (filter == 'Pengeluaran') return e.type == 'expense';
      if (filter == 'Produk') return e.type == 'sale';
      return false;
    }).toList();

    return Column(
      children: [
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.all(12),
          child: Row(
            children: ['Semua', 'Pendapatan', 'Pengeluaran', 'Produk']
                .map((f) => Padding(
                      padding: const EdgeInsets.only(right: 8),
                      child: ChoiceChip(
                        label: Text(f),
                        selected: filter == f,
                        onSelected: (_) => setState(() => filter = f),
                      ),
                    ))
                .toList(),
          ),
        ),
        Expanded(
          child: filtered.isEmpty
              ? const Center(child: Text('Belum ada riwayat transaksi'))
              : ListView.builder(
                  padding: const EdgeInsets.fromLTRB(12, 0, 12, 90),
                  itemCount: filtered.length,
                  itemBuilder: (context, index) {
                    final e = filtered[index];
                    final isExpense = e.type == 'expense';
                    final color = isExpense
                        ? red
                        : (e.type == 'sale' ? Colors.deepPurple : green);
                    final label = e.type == 'expense'
                        ? 'Pengeluaran'
                        : (e.type == 'sale' ? 'Penjualan' : 'Pendapatan');

                    return Card(
                      color: Colors.white,
                      child: ListTile(
                        leading: Icon(
                          isExpense
                              ? Icons.south
                              : (e.type == 'sale'
                                  ? Icons.shopping_bag
                                  : Icons.north),
                          color: color,
                        ),
                        title: Text(
                          e.note.isEmpty ? label : e.note,
                          style: const TextStyle(fontWeight: FontWeight.bold),
                        ),
                        subtitle: Text(
                          '${dates.format(e.date)} • ${e.status} • ${e.method}',
                        ),
                        trailing: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          crossAxisAlignment: CrossAxisAlignment.end,
                          children: [
                            Text(
                              money.format(e.amount),
                              style: const TextStyle(
                                fontWeight: FontWeight.w900,
                              ),
                            ),
                            IconButton(
                              icon: const Icon(
                                Icons.delete_outline,
                                color: red,
                                size: 19,
                              ),
                              padding: EdgeInsets.zero,
                              constraints: const BoxConstraints(),
                              onPressed: () => widget.onDelete(e),
                            ),
                          ],
                        ),
                      ),
                    );
                  },
                ),
        ),
      ],
    );
  }
}
