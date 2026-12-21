import 'dart:math';
import 'dart:async';
import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:flutter/material.dart';
import 'package:chess/chess.dart' as chess;
import 'game_hub.dart';

const gold=Color(0xFFD5A52E), bg=Color(0xFFFFF8E9), panel=Color(0xFFFFFFFF), cream=Color(0xFFFFF3D7), brown=Color(0xFFB88755);
bool isWhiteTurn(chess.Chess game)=>game.turn.index==0;

class _NetworkBadge extends StatefulWidget { const _NetworkBadge(); @override State<_NetworkBadge> createState()=>_NetworkBadgeState(); }
class _NetworkBadgeState extends State<_NetworkBadge> {
 bool connected=false; StreamSubscription<List<ConnectivityResult>>? sub;
 @override void initState(){super.initState(); _check(); sub=Connectivity().onConnectivityChanged.listen(_update);}
 Future<void> _check() async {try{_update(await Connectivity().checkConnectivity());}catch(_){}}
 void _update(List<ConnectivityResult> results){if(!mounted)return;setState(()=>connected=results.any((r)=>r!=ConnectivityResult.none));}
 @override void dispose(){sub?.cancel();super.dispose();}
 @override Widget build(BuildContext context)=>Container(padding:const EdgeInsets.symmetric(horizontal:11,vertical:7),decoration:BoxDecoration(color:Colors.white.withOpacity(.08),borderRadius:BorderRadius.circular(30),border:Border.all(color:Colors.white.withOpacity(.1))),child:Row(children:[Icon(connected?Icons.wifi_rounded:Icons.wifi_off_rounded,size:13,color:connected?Colors.greenAccent:gold),const SizedBox(width:6),Text(connected?'TERHUBUNG':'TANPA JARINGAN',style:TextStyle(fontSize:9,fontWeight:FontWeight.w900,letterSpacing:.7,color:connected?Colors.greenAccent:gold))]));
}
void main()=>runApp(const KingRakaApp());

class KingRakaApp extends StatelessWidget {
 const KingRakaApp({super.key});
 @override Widget build(BuildContext context)=>MaterialApp(title:'KING RAKA',debugShowCheckedModeBanner:false,theme:ThemeData(useMaterial3:true,brightness:Brightness.light,scaffoldBackgroundColor:bg,colorScheme:ColorScheme.fromSeed(seedColor:gold,brightness:Brightness.light)),home:GameHubPage(onOpenChess:(context,vsBot,level)=>Navigator.push(context,MaterialPageRoute(builder:(_)=>GamePage(vsBot:vsBot,level:level)))));
}

class HomePage extends StatelessWidget {
 const HomePage({super.key});
 void open(BuildContext c,bool bot,[int level=1])=>Navigator.push(c,MaterialPageRoute(builder:(_)=>GamePage(vsBot:bot,level:level)));
 @override Widget build(BuildContext context)=>Scaffold(
  body:Container(
   decoration:const BoxDecoration(gradient:LinearGradient(begin:Alignment.topLeft,end:Alignment.bottomRight,colors:[Color(0xFF243746),Color(0xFF101820),Color(0xFF090F15)])),
   child:SafeArea(child:Center(child:SingleChildScrollView(padding:const EdgeInsets.fromLTRB(22,24,22,28),child:ConstrainedBox(constraints:const BoxConstraints(maxWidth:470),child:Column(crossAxisAlignment:CrossAxisAlignment.stretch,children:[
    Row(mainAxisAlignment:MainAxisAlignment.spaceBetween,children:[
     const Text('CATUR • SIAP DIMAINKAN',style:TextStyle(fontSize:10,fontWeight:FontWeight.w800,letterSpacing:1.8,color:Color(0xFFB9C7D2))),
     const _NetworkBadge()
    ]),
    const SizedBox(height:26),
    TweenAnimationBuilder<double>(tween:Tween(begin:.82,end:1),duration:const Duration(milliseconds:850),curve:Curves.easeOutBack,builder:(context,value,child)=>Transform.scale(scale:value,child:child),child:Container(height:214,decoration:BoxDecoration(borderRadius:BorderRadius.circular(30),gradient:const LinearGradient(begin:Alignment.topLeft,end:Alignment.bottomRight,colors:[Color(0xFF344B5B),Color(0xFF17232D)]),border:Border.all(color:gold.withOpacity(.45)),boxShadow:[BoxShadow(color:gold.withOpacity(.12),blurRadius:35,spreadRadius:1)]),child:Stack(children:[
     Positioned(right:-16,top:-38,child:Icon(Icons.auto_awesome,size:160,color:Colors.white.withOpacity(.035))),
     Positioned(right:22,bottom:-15,child:Icon(Icons.grid_4x4_rounded,size:128,color:gold.withOpacity(.07))),
     Center(child:Column(mainAxisAlignment:MainAxisAlignment.center,children:[
      Container(width:78,height:78,decoration:BoxDecoration(color:gold.withOpacity(.13),shape:BoxShape.circle,border:Border.all(color:gold.withOpacity(.6))),child:const Icon(Icons.workspace_premium_rounded,size:48,color:gold)),
      const SizedBox(height:13),const Text('KING RAKA',style:TextStyle(fontSize:31,fontWeight:FontWeight.w900,letterSpacing:3,color:Color(0xFFFFE9AE))),
      const SizedBox(height:5),Text('RULE THE BOARD',style:TextStyle(fontSize:10,fontWeight:FontWeight.w800,letterSpacing:3,color:Colors.white.withOpacity(.65))),
     ]))
    ]))),
    const SizedBox(height:24),
    const Text('PILIH MODE PERMAINAN',style:TextStyle(fontSize:17,fontWeight:FontWeight.w900,letterSpacing:1.2)),
    const SizedBox(height:6),Text('Asah strategi dan menangkan setiap pertandingan.',style:TextStyle(fontSize:12,color:const Color(0xFF77818A))),
    const SizedBox(height:17),
    _MenuButton(icon:Icons.smart_toy_rounded,title:'LAWAN KOMPUTER',subtitle:'4 tingkat kesulitan · Bisa dimainkan kapan saja',tag:'SOLO',onTap:()=>levels(context)),
    const SizedBox(height:12),
    _MenuButton(icon:Icons.people_alt_rounded,title:'DUA PEMAIN (1 HP)',subtitle:'Dua pemain · satu perangkat · tanpa internet',tag:'2 PEMAIN',onTap:()=>open(context,false)),
    const SizedBox(height:20),
    Container(padding:const EdgeInsets.all(15),decoration:BoxDecoration(color:Colors.white.withOpacity(.045),borderRadius:BorderRadius.circular(18),border:Border.all(color:Colors.white.withOpacity(.07))),child:Row(children:[
     const Icon(Icons.lightbulb_outline_rounded,color:gold,size:22),const SizedBox(width:12),Expanded(child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[
      const Text('CATUR KLASIK, CARA KAMU',style:TextStyle(fontSize:10,fontWeight:FontWeight.w900,letterSpacing:1,color:gold)),
      const SizedBox(height:4),Text('Lawan komputer KING RAKA atau tantang teman di satu HP.',style:TextStyle(fontSize:11,height:1.4,color:Colors.white.withOpacity(.65)))
     ]))
    ])),
    const SizedBox(height:22),Center(child:Text('KING RAKA  •  BERPIKIR. ATUR STRATEGI. MENANG.',style:TextStyle(fontSize:9,letterSpacing:1.4,color:Colors.white.withOpacity(.3))))
   ])))))
  )
 );
 void levels(BuildContext context){
  const choices=[(1,'PEMULA','Permainan santai','Cocok untuk mulai bermain',Icons.sentiment_satisfied_alt_rounded),(2,'MENENGAH','Tantangan seimbang','Butuh sedikit strategi',Icons.psychology_alt_rounded),(3,'MAHIR','Lawan taktis','Siapkan strategi lebih matang',Icons.bolt_rounded),(4,'AHLI','Tantangan tertinggi','Gunakan strategi terbaikmu',Icons.workspace_premium_rounded)];
  showModalBottomSheet(context:context,backgroundColor:const Color(0xFF1B2935),showDragHandle:true,isScrollControlled:true,builder:(ctx)=>Padding(padding:const EdgeInsets.fromLTRB(20,8,20,30),child:Column(mainAxisSize:MainAxisSize.min,children:[
   const Text('PILIH LEVEL KOMPUTER',style:TextStyle(fontWeight:FontWeight.w900,color:gold,letterSpacing:1.7,fontSize:16)),
   const SizedBox(height:6),Text('Pilih tingkat kesulitan lawan.',style:TextStyle(fontSize:11,color:Colors.white.withOpacity(.55))),
   const SizedBox(height:18),
   for(final item in choices)Padding(padding:const EdgeInsets.only(bottom:10),child:Material(color:const Color(0xFF263847),borderRadius:BorderRadius.circular(16),child:InkWell(borderRadius:BorderRadius.circular(16),onTap:(){Navigator.pop(ctx);open(context,true,item.$1);},child:Padding(padding:const EdgeInsets.all(15),child:Row(children:[
    Container(width:45,height:45,decoration:BoxDecoration(color:gold.withOpacity(.13),borderRadius:BorderRadius.circular(13)),child:Icon(item.$5,color:gold)),
    const SizedBox(width:13),Expanded(child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[
     Text(item.$2,style:const TextStyle(fontSize:12,fontWeight:FontWeight.w900,letterSpacing:1)),const SizedBox(height:3),Text(item.$3+' · '+item.$4,style:TextStyle(fontSize:10,color:Colors.white.withOpacity(.55)))
    ])),const Icon(Icons.arrow_forward_ios_rounded,size:14,color:gold)
   ]))))),
  ])));
 }
}

class _MenuButton extends StatelessWidget{
 final IconData icon;final String title,subtitle,tag;final VoidCallback onTap;
 const _MenuButton({required this.icon,required this.title,required this.subtitle,required this.tag,required this.onTap});
 @override Widget build(BuildContext context)=>Material(color:const Color(0xFF1B2935),borderRadius:BorderRadius.circular(19),child:InkWell(borderRadius:BorderRadius.circular(19),onTap:onTap,child:Container(padding:const EdgeInsets.all(16),decoration:BoxDecoration(borderRadius:BorderRadius.circular(19),border:Border.all(color:gold.withOpacity(.19)),boxShadow:[BoxShadow(color:Colors.black.withOpacity(.12),blurRadius:14,offset:const Offset(0,6))]),child:Row(children:[
  Container(width:53,height:53,decoration:BoxDecoration(gradient:LinearGradient(colors:[gold.withOpacity(.24),gold.withOpacity(.07)]),borderRadius:BorderRadius.circular(16)),child:Icon(icon,color:gold,size:27)),
  const SizedBox(width:14),Expanded(child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[
   Text(title,style:const TextStyle(fontWeight:FontWeight.w900,letterSpacing:.9,fontSize:14)),const SizedBox(height:5),Text(subtitle,style:TextStyle(color:Colors.white.withOpacity(.56),fontSize:10))
  ])),
  const SizedBox(width:6),Column(crossAxisAlignment:CrossAxisAlignment.end,children:[
   Container(padding:const EdgeInsets.symmetric(horizontal:8,vertical:5),decoration:BoxDecoration(color:gold.withOpacity(.13),borderRadius:BorderRadius.circular(20)),child:Text(tag,style:const TextStyle(color:gold,fontSize:8,fontWeight:FontWeight.w900,letterSpacing:.7))),
   const SizedBox(height:7),const Icon(Icons.arrow_forward_rounded,color:gold,size:18)
  ])
 ]))));
}


class ChessPiecePainter extends CustomPainter {
 final String piece;
 ChessPiecePainter(this.piece);
 @override
 void paint(Canvas canvas, Size size) {
  canvas.save();
  canvas.scale(size.width/100,size.height/100);
  final white=piece==piece.toUpperCase();
  final fill=Paint()..color=white?const Color(0xFFFFF8E9):const Color(0xFF202124)..style=PaintingStyle.fill;
  final line=Paint()..color=white?const Color(0xFF8B765B):const Color(0xFF090B0D)..style=PaintingStyle.stroke..strokeWidth=3.2..strokeJoin=StrokeJoin.round..strokeCap=StrokeCap.round;
  void shape(List<Offset> pts) {
   final p=Path()..moveTo(pts.first.dx,pts.first.dy);
   for(final pt in pts.skip(1)) { p.lineTo(pt.dx,pt.dy); }
   p.close(); canvas.drawPath(p,fill); canvas.drawPath(p,line);
  }
  void circle(double x,double y,double r) { canvas.drawCircle(Offset(x,y),r,fill); canvas.drawCircle(Offset(x,y),r,line); }
  void base() {
   shape([const Offset(20,88),const Offset(25,81),const Offset(75,81),const Offset(80,88),const Offset(78,94),const Offset(22,94)]);
   shape([const Offset(27,80),const Offset(32,75),const Offset(68,75),const Offset(73,80)]);
  }
  switch(piece.toLowerCase()) {
   case 'p':
    circle(50,22,12);
    shape([const Offset(43,35),const Offset(57,35),const Offset(61,48),const Offset(68,72),const Offset(32,72),const Offset(39,48)]);
    base();
   case 'r':
    shape([const Offset(29,18),const Offset(40,18),const Offset(40,28),const Offset(60,28),const Offset(60,18),const Offset(71,18),const Offset(71,39),const Offset(65,44),const Offset(65,73),const Offset(35,73),const Offset(35,44),const Offset(29,39)]);
    shape([const Offset(24,10),const Offset(39,10),const Offset(39,18),const Offset(50,18),const Offset(50,10),const Offset(61,10),const Offset(61,18),const Offset(76,18),const Offset(76,10),const Offset(83,10),const Offset(83,32),const Offset(17,32),const Offset(17,10)]);
    base();
   case 'n':
    shape([const Offset(25,75),const Offset(30,59),const Offset(24,43),const Offset(35,23),const Offset(55,10),const Offset(52,25),const Offset(69,35),const Offset(77,57),const Offset(70,75)]);
    circle(58,32,3);
    base();
   case 'b':
    shape([const Offset(50,10),const Offset(63,25),const Offset(58,39),const Offset(69,67),const Offset(31,67),const Offset(42,39),const Offset(37,25)]);
    circle(50,12,4);
    canvas.drawLine(const Offset(42,48),const Offset(58,31),line);
    base();
   case 'q':
    shape([const Offset(30,35),const Offset(23,70),const Offset(77,70),const Offset(70,35),const Offset(61,45),const Offset(50,31),const Offset(39,45)]);
    shape([const Offset(18,25),const Offset(31,39),const Offset(50,27),const Offset(69,39),const Offset(82,25),const Offset(74,55),const Offset(26,55)]);
    circle(18,20,5); circle(31,12,5); circle(50,9,5); circle(69,12,5); circle(82,20,5);
    base();
   case 'k':
    shape([const Offset(31,34),const Offset(69,34),const Offset(64,49),const Offset(72,72),const Offset(28,72),const Offset(36,49)]);
    shape([const Offset(45,5),const Offset(55,5),const Offset(55,16),const Offset(66,16),const Offset(66,25),const Offset(55,25),const Offset(55,31),const Offset(45,31),const Offset(45,25),const Offset(34,25),const Offset(34,16),const Offset(45,16)]);
    base();
  }
  canvas.restore();
 }
 @override bool shouldRepaint(covariant ChessPiecePainter oldDelegate)=>oldDelegate.piece!=piece;
}

class GamePage extends StatefulWidget{
 final bool vsBot;final int level;
 const GamePage({super.key,required this.vsBot,required this.level});
 @override State<GamePage> createState()=>_GamePageState();
}
class _GamePageState extends State<GamePage>{
 chess.Chess game=chess.Chess();
 String? selected,lastFrom,lastTo;
 List<Map<String,dynamic>> destinations=[];
 final List<String> previousFens=[];
 bool botThinking=false;
 static const glyph={'p':'♟','n':'♞','b':'♝','r':'♜','q':'♛','k':'♚','P':'♙','N':'♘','B':'♗','R':'♖','Q':'♕','K':'♔'};

 String? pieceAt(String square){
  final rank=8-int.parse(square[1]),file=square.codeUnitAt(0)-97;var col=0;
  for(final ch in game.fen.split(' ')[0].split('/')[rank].split('')){
   if(RegExp(r'[1-8]').hasMatch(ch)){col+=int.parse(ch);}else{if(col==file)return ch;col++;}
  }return null;
 }
 List<Map<String,dynamic>> legalMoves()=>(game.moves({'verbose':true}) as List).map((e)=>Map<String,dynamic>.from(e as Map)).toList();
 bool get finished=>game.game_over;
 String get status{
  if(game.in_checkmate)return isWhiteTurn(game)?'SKAKMAT · HITAM MENANG':'SKAKMAT · PUTIH MENANG';
  if(game.in_stalemate)return 'REMIS · PAT';
  if(game.in_draw)return 'REMIS';
  if(game.in_check)return (isWhiteTurn(game)?'PUTIH':'HITAM')+' JALAN · SKAK!';
  return (isWhiteTurn(game)?'PUTIH':'HITAM')+' JALAN';
 }
 void tapSquare(String sq){
  if(finished||botThinking||(widget.vsBot&&!isWhiteTurn(game)))return;
  final piece=pieceAt(sq);
  if(selected!=null){final found=destinations.where((m)=>m['to']==sq).toList();if(found.isNotEmpty){makeMove(selected!,sq,found.first);return;}}
  if(piece!=null&&((isWhiteTurn(game)&&piece==piece.toUpperCase())||(!isWhiteTurn(game)&&piece==piece.toLowerCase()))){
   setState((){selected=sq;destinations=legalMoves().where((m)=>m['from']==sq).toList();});
  }else{setState((){selected=null;destinations=[];});}
 }
 Future<void> makeMove(String from,String to,Map<String,dynamic> move)async{
  String? promotion=move['promotion'] as String?;
  if(promotion!=null){
   promotion=await showDialog<String>(context:context,builder:(ctx)=>AlertDialog(backgroundColor:panel,title:const Text('NAIKKAN PION'),content:Wrap(spacing:8,children:[for(final p in ['q','r','b','n'])TextButton(onPressed:()=>Navigator.pop(ctx,p),child:Text(p.toUpperCase(),style:const TextStyle(color:gold,fontSize:24)))])));
   if(promotion==null||!mounted)return;
  }
  setState(() { previousFens.add(game.fen); game.move({'from':from,'to':to,if(promotion!=null)'promotion':promotion}); lastFrom=from; lastTo=to; selected=null; destinations=[]; });
  if(widget.vsBot&&!finished&&!isWhiteTurn(game))await botMove();
 }
 double material(chess.Chess pos){
  var score=0.0;
  for(final p in pos.fen.split(' ')[0].split('')){
   final value=switch(p.toLowerCase()){'q'=>9.0,'r'=>5.0,'b'=>3.2,'n'=>3.0,'p'=>1.0,_=>0.0};
   score+=p==p.toUpperCase()?value:-value;
  }return score;
 }
 Future<void> botMove()async{
  setState(()=>botThinking=true);await Future.delayed(const Duration(milliseconds:350));
  final options=legalMoves();if(options.isEmpty||!mounted){if(mounted)setState(()=>botThinking=false);return;}
  final scored=<({Map<String,dynamic> move,double score})>[];
  for(final m in options){
   final copy=chess.Chess.fromFEN(game.fen);copy.move(m['san']);var score=-material(copy);
   final dest=m['to'] as String;final file=dest.codeUnitAt(0)-97;final rank=int.parse(dest[1]);
   score+=((3.5-(file-3.5).abs())+(3.5-(rank-4.5).abs()))*(widget.level >= 3 ? 0.08 : 0.025);
   if(m['captured']!=null)score+=widget.level == 1 ? 0.2 : 0.8;
   if((m['san'] as String).contains('+'))score+=widget.level >= 3 ? 0.5 : 0.15;
   scored.add((move:m,score:score));
  }
  scored.sort((a,b)=>b.score.compareTo(a.score));final rng=Random();
  final chosen=widget.level==1?options[rng.nextInt(options.length)]:widget.level==2?scored[rng.nextInt(min(3,scored.length))].move:scored.first.move;
  if(!mounted)return;
  setState(() { previousFens.add(game.fen); game.move(chosen['san']); lastFrom=chosen['from']; lastTo=chosen['to']; botThinking=false; selected=null; destinations=[]; });
 }
 void restart()=>setState(() { game=chess.Chess(); selected=null; destinations=[]; previousFens.clear(); lastFrom=null; lastTo=null; botThinking=false; });
 void undo(){
  if(previousFens.isEmpty||botThinking)return;
  setState((){
   game=chess.Chess.fromFEN(previousFens.removeLast());
   if(widget.vsBot&&previousFens.isNotEmpty)game=chess.Chess.fromFEN(previousFens.removeLast());
   selected=null;destinations=[];lastFrom=null;lastTo=null;
  });
 }
 @override Widget build(BuildContext context){
  final whiteTurn=isWhiteTurn(game);
  final levelName=['','PEMULA','MENENGAH','MAHIR','AHLI'][widget.level];
  return Scaffold(
   body:Container(
    decoration:const BoxDecoration(gradient:LinearGradient(begin:Alignment.topCenter,end:Alignment.bottomCenter,colors:[Color(0xFFFFFDF7),bg,Color(0xFFF0E4CE)])),
    child:SafeArea(child:LayoutBuilder(builder:(context,box){
     final boardSize=min(box.maxWidth-28,box.maxHeight-230).clamp(250.0,560.0).toDouble();
     return SingleChildScrollView(padding:const EdgeInsets.fromLTRB(14,8,14,22),child:Center(child:SizedBox(width:boardSize,child:Column(children:[
      Row(children:[
       IconButton(onPressed:()=>Navigator.pop(context),style:IconButton.styleFrom(backgroundColor:Colors.white.withOpacity(.07)),icon:const Icon(Icons.arrow_back_rounded)),
       const SizedBox(width:8),const Expanded(child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[
        Text('KING RAKA',style:TextStyle(color:gold,fontSize:15,fontWeight:FontWeight.w900,letterSpacing:2)),
        Text('PERTANDINGAN BERLANGSUNG',style:TextStyle(color:Color(0xFF9BAAB5),fontSize:9,letterSpacing:1.5,fontWeight:FontWeight.w700))
       ])),
       IconButton(onPressed:restart,style:IconButton.styleFrom(backgroundColor:Colors.white.withOpacity(.07)),icon:const Icon(Icons.refresh_rounded,color:gold))
      ]),
      const SizedBox(height:13),
      playerBar('HITAM',widget.vsBot?'KOMPUTER KING RAKA · '+levelName:'PEMAIN 2',!whiteTurn,true),
      const SizedBox(height:12),
      Container(padding:const EdgeInsets.all(5),decoration:BoxDecoration(color:const Color(0xFF263847),borderRadius:BorderRadius.circular(13),border:Border.all(color:gold.withOpacity(.55)),boxShadow:[BoxShadow(color:Colors.black.withOpacity(.28),blurRadius:22,offset:const Offset(0,10))]),child:board(boardSize-10)),
      const SizedBox(height:12),
      playerBar('PUTIH','PEMAIN 1',whiteTurn,false),
      const SizedBox(height:14),
      Container(width:double.infinity,padding:const EdgeInsets.symmetric(horizontal:15,vertical:14),decoration:BoxDecoration(color:const Color(0xFF1B2935),borderRadius:BorderRadius.circular(16),border:Border.all(color:gold.withOpacity(.16))),child:Row(children:[
       Container(width:34,height:34,decoration:BoxDecoration(color:(finished?gold:(game.in_check?Colors.redAccent:Colors.greenAccent)).withOpacity(.13),borderRadius:BorderRadius.circular(11)),child:Icon(finished?Icons.flag_rounded:(game.in_check?Icons.warning_amber_rounded:Icons.hourglass_top_rounded),size:18,color:finished?gold:(game.in_check?Colors.redAccent:Colors.greenAccent))),
       const SizedBox(width:11),Expanded(child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[
        Text(finished?'PERMAINAN SELESAI':botThinking?'KOMPUTER SEDANG BERPIKIR':game.in_check?'SKAK!':'GILIRAN BERMAIN',style:const TextStyle(fontSize:9,fontWeight:FontWeight.w900,letterSpacing:1.2,color:gold)),
        const SizedBox(height:3),Text(botThinking?'KING RAKA sedang menentukan langkah…':status,style:const TextStyle(fontSize:11,fontWeight:FontWeight.w800))
       ])),
       if(widget.vsBot)Container(padding:const EdgeInsets.symmetric(horizontal:9,vertical:6),decoration:BoxDecoration(color:gold.withOpacity(.12),borderRadius:BorderRadius.circular(9)),child:Text('TINGKAT '+widget.level.toString(),style:const TextStyle(color:gold,fontWeight:FontWeight.w900,fontSize:10)))
      ])),
      const SizedBox(height:12),
      Row(children:[
       Expanded(child:OutlinedButton.icon(style:OutlinedButton.styleFrom(foregroundColor:const Color(0xFF263746),side:const BorderSide(color:Color(0xFFD8D0C1)),padding:const EdgeInsets.symmetric(vertical:13),shape:RoundedRectangleBorder(borderRadius:BorderRadius.circular(13))),onPressed:previousFens.isEmpty||botThinking?null:undo,icon:const Icon(Icons.undo_rounded,size:18),label:const Text('URUNG'))),
       const SizedBox(width:10),
       Expanded(child:FilledButton.icon(style:FilledButton.styleFrom(backgroundColor:gold,foregroundColor:bg,padding:const EdgeInsets.symmetric(vertical:13),shape:RoundedRectangleBorder(borderRadius:BorderRadius.circular(13))),onPressed:restart,icon:const Icon(Icons.casino_outlined,size:18),label:const Text('PERMAINAN BARU',style:TextStyle(fontWeight:FontWeight.w900))))
      ]),
      const SizedBox(height:14),Text('KING RAKA  •  MODE LOKAL',style:TextStyle(fontSize:9,letterSpacing:1.5,color:const Color(0xFF8E887C)))
     ]))));
    }))
   )
  );
 }
 Widget playerBar(String name,String detail,bool active,bool top)=>AnimatedContainer(
  duration:const Duration(milliseconds:220),
  padding:const EdgeInsets.symmetric(horizontal:14,vertical:12),
  decoration:BoxDecoration(
   gradient:LinearGradient(colors:active?[const Color(0xFF594A27),const Color(0xFF293847)]:[const Color(0xFF1B2935),const Color(0xFF17232D)]),
   borderRadius:BorderRadius.circular(15),
   border:Border.all(color:active?gold.withOpacity(.75):Colors.white.withOpacity(.07)),
   boxShadow:active?[BoxShadow(color:gold.withOpacity(.09),blurRadius:15)]:[],
  ),
  child:Row(children:[
   Container(width:38,height:38,decoration:BoxDecoration(color:top?const Color(0xFFFFE7A8):cream,borderRadius:BorderRadius.circular(12),border:Border.all(color:top?Colors.white24:gold.withOpacity(.45))),child:Icon(top?Icons.smart_toy_rounded:Icons.person_rounded,size:21,color:const Color(0xFF263746))),
   const SizedBox(width:11),
   Expanded(child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[
    Text(name,style:TextStyle(fontWeight:FontWeight.w900,fontSize:11,letterSpacing:1,color:active?const Color(0xFF8A6417):const Color(0xFF263746))),
    const SizedBox(height:3),Text(detail,style:TextStyle(fontSize:9,color:Colors.white.withOpacity(.55)))
   ])),
   if(active)Container(padding:const EdgeInsets.symmetric(horizontal:9,vertical:6),decoration:BoxDecoration(color:gold.withOpacity(.14),borderRadius:BorderRadius.circular(20)),child:const Row(children:[Icon(Icons.circle,size:6,color:gold),SizedBox(width:5),Text('JALAN',style:TextStyle(color:gold,fontWeight:FontWeight.w900,fontSize:8,letterSpacing:.8))]))
  ]),
 );
 Widget board(double size){
  final cell=size/8;
  return Container(padding:const EdgeInsets.all(3),decoration:BoxDecoration(border:Border.all(color:gold,width:2),borderRadius:BorderRadius.circular(5),boxShadow:[BoxShadow(color:Colors.black.withOpacity(.35),blurRadius:18,offset:const Offset(0,8))]),child:Column(children:List.generate(8,(r)=>Row(children:List.generate(8,(f){
   final sq=String.fromCharCode(97+f)+(8-r).toString(),piece=pieceAt(sq);final light=(r+f).isEven;
   final isSelected=selected==sq,target=destinations.any((m)=>m['to']==sq),last=lastFrom==sq||lastTo==sq,whitePiece=piece!=null&&piece==piece.toUpperCase();
   return GestureDetector(onTap:()=>tapSquare(sq),child:Container(width:cell,height:cell,color:isSelected?gold:last?const Color(0xFFD8B96A):light?cream:brown,child:Stack(alignment:Alignment.center,children:[
    if(target)Container(width:piece==null?cell*.24:cell*.82,height:piece==null?cell*.24:cell*.82,decoration:BoxDecoration(shape:BoxShape.circle,color:piece==null?const Color(0x990B3928):Colors.transparent,border:piece==null?null:Border.all(color:const Color(0xAA0B3928),width:3))),
    if(piece!=null)CustomPaint(size:Size.square(cell*.78),painter:ChessPiecePainter(piece)),
    if(f==0)Positioned(left:3,top:2,child:Text((8-r).toString(),style:TextStyle(fontSize:8,fontWeight:FontWeight.bold,color:light?brown:cream))),
    if(r==7)Positioned(right:3,bottom:1,child:Text(String.fromCharCode(97+f),style:TextStyle(fontSize:8,fontWeight:FontWeight.bold,color:light?brown:cream))),
   ])));
  })))));
 }
}
