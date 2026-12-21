import 'dart:math';
import 'package:flutter/material.dart';
import 'package:chess/chess.dart' as chess;

const gold=Color(0xFFE5B84B), bg=Color(0xFF101820), panel=Color(0xFF1B2935), cream=Color(0xFFF0D9B5), brown=Color(0xFF9B6B45);
void main()=>runApp(const KingRakaApp());

class KingRakaApp extends StatelessWidget {
 const KingRakaApp({super.key});
 @override Widget build(BuildContext context)=>MaterialApp(title:'KING RAKA',debugShowCheckedModeBanner:false,theme:ThemeData(useMaterial3:true,brightness:Brightness.dark,scaffoldBackgroundColor:bg,colorScheme:ColorScheme.fromSeed(seedColor:gold,brightness:Brightness.dark)),home:const HomePage());
}

class HomePage extends StatelessWidget {
 const HomePage({super.key});
 void open(BuildContext c,bool bot,[int level=1])=>Navigator.push(c,MaterialPageRoute(builder:(_)=>GamePage(vsBot:bot,level:level)));
 @override Widget build(BuildContext context)=>Scaffold(body:SafeArea(child:Center(child:SingleChildScrollView(padding:const EdgeInsets.all(24),child:ConstrainedBox(constraints:const BoxConstraints(maxWidth:460),child:Column(mainAxisAlignment:MainAxisAlignment.center,children:[
 const SizedBox(height:25),
 Container(width:112,height:112,decoration:BoxDecoration(color:panel,borderRadius:BorderRadius.circular(30),border:Border.all(color:gold,width:2),boxShadow:[BoxShadow(color:gold.withOpacity(.16),blurRadius:26)]),child:const Center(child:Text('♛',style:TextStyle(fontSize:76,color:gold,height:1)))),
 const SizedBox(height:22),const Text('KING RAKA',style:TextStyle(fontSize:34,fontWeight:FontWeight.w900,letterSpacing:3,color:gold)),
 const SizedBox(height:8),Text('THE ROYAL CHESS EXPERIENCE',style:TextStyle(fontSize:11,letterSpacing:2.2,color:Colors.white.withOpacity(.55))),
 const SizedBox(height:42),
 _MenuButton(icon:Icons.smart_toy_rounded,title:'PLAY VS BOT',subtitle:'Challenge the computer',onTap:()=>levels(context)),
 const SizedBox(height:14),
 _MenuButton(icon:Icons.people_alt_rounded,title:'LOCAL 1 VS 1',subtitle:'Two players · one device · offline',onTap:()=>open(context,false)),
 const SizedBox(height:14),
 _MenuButton(icon:Icons.info_outline_rounded,title:'ABOUT KING RAKA',subtitle:'Classic chess, anytime',onTap:()=>showAboutDialog(context:context,applicationName:'KING RAKA',applicationVersion:'1.0.0',children:const[Text('A chess game that can be played without an internet connection.')])),
 const SizedBox(height:38),Text('THINK. MOVE. CONQUER.',style:TextStyle(color:Colors.white.withOpacity(.35),letterSpacing:2,fontSize:10)),
]))))));
 void levels(BuildContext context){
  showModalBottomSheet(context:context,backgroundColor:panel,showDragHandle:true,builder:(ctx)=>Padding(padding:const EdgeInsets.fromLTRB(22,8,22,28),child:Column(mainAxisSize:MainAxisSize.min,children:[
   const Text('CHOOSE YOUR OPPONENT',style:TextStyle(fontWeight:FontWeight.w900,color:gold,letterSpacing:1.5,fontSize:16)),const SizedBox(height:18),
   for(final item in [(1,'BEGINNER','Easy moves'),(2,'INTERMEDIATE','More thoughtful'),(3,'ADVANCED','Looks for tactics'),(4,'MASTER','Strongest available level')])
    Padding(padding:const EdgeInsets.only(bottom:9),child:OutlinedButton(style:OutlinedButton.styleFrom(foregroundColor:Colors.white,side:BorderSide(color:gold.withOpacity(.45)),padding:const EdgeInsets.symmetric(vertical:14)),onPressed:(){Navigator.pop(ctx);open(context,true,item.$1);},child:Row(children:[const SizedBox(width:10),const Icon(Icons.auto_awesome,color:gold),const SizedBox(width:14),Expanded(child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[Text(item.$2,style:const TextStyle(fontWeight:FontWeight.w800,letterSpacing:1)),Text(item.$3,style:TextStyle(fontSize:11,color:Colors.white.withOpacity(.55)))])),const Icon(Icons.chevron_right,color:gold)]))),
  ])));
 }
}

class _MenuButton extends StatelessWidget{
 final IconData icon;final String title,subtitle;final VoidCallback onTap;
 const _MenuButton({required this.icon,required this.title,required this.subtitle,required this.onTap});
 @override Widget build(BuildContext context)=>Material(color:panel,borderRadius:BorderRadius.circular(20),child:InkWell(borderRadius:BorderRadius.circular(20),onTap:onTap,child:Container(padding:const EdgeInsets.all(18),decoration:BoxDecoration(borderRadius:BorderRadius.circular(20),border:Border.all(color:Colors.white.withOpacity(.07))),child:Row(children:[
  Container(width:50,height:50,decoration:BoxDecoration(color:gold.withOpacity(.13),borderRadius:BorderRadius.circular(15)),child:Icon(icon,color:gold,size:26)),const SizedBox(width:15),
  Expanded(child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[Text(title,style:const TextStyle(fontWeight:FontWeight.w900,letterSpacing:.8,fontSize:14)),const SizedBox(height:4),Text(subtitle,style:TextStyle(color:Colors.white.withOpacity(.55),fontSize:11))])),
  const Icon(Icons.arrow_forward_ios_rounded,size:15,color:gold),
 ]))));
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
  if(game.in_checkmate)return game.turn==chess.WHITE?'CHECKMATE · BLACK WINS':'CHECKMATE · WHITE WINS';
  if(game.in_stalemate)return 'DRAW · STALEMATE';
  if(game.in_draw)return 'DRAW';
  if(game.in_check)return (game.turn==chess.WHITE?'WHITE':'BLACK')+' TO MOVE · CHECK!';
  return (game.turn==chess.WHITE?'WHITE':'BLACK')+' TO MOVE';
 }
 void tapSquare(String sq){
  if(finished||botThinking||(widget.vsBot&&game.turn==chess.BLACK))return;
  final piece=pieceAt(sq);
  if(selected!=null){final found=destinations.where((m)=>m['to']==sq).toList();if(found.isNotEmpty){makeMove(selected!,sq,found.first);return;}}
  if(piece!=null&&((game.turn==chess.WHITE&&piece==piece.toUpperCase())||(game.turn==chess.BLACK&&piece==piece.toLowerCase()))){
   setState((){selected=sq;destinations=legalMoves().where((m)=>m['from']==sq).toList();});
  }else{setState((){selected=null;destinations=[];}}
 }
 Future<void> makeMove(String from,String to,Map<String,dynamic> move)async{
  String? promotion=move['promotion'] as String?;
  if(promotion!=null){
   promotion=await showDialog<String>(context:context,builder:(ctx)=>AlertDialog(backgroundColor:panel,title:const Text('PROMOTE PAWN'),content:Wrap(spacing:8,children:[for(final p in ['q','r','b','n'])TextButton(onPressed:()=>Navigator.pop(ctx,p),child:Text(p.toUpperCase(),style:const TextStyle(color:gold,fontSize:24)))])));
   if(promotion==null||!mounted)return;
  }
  setState(() { previousFens.add(game.fen); game.move({'from':from,'to':to,if(promotion!=null)'promotion':promotion}); lastFrom=from; lastTo=to; selected=null; destinations=[]; });
  if(widget.vsBot&&!finished&&game.turn==chess.BLACK)await botMove();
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
   score+=((3.5-(file-3.5).abs())+(3.5-(rank-4.5).abs()))*(widget.level>=3?.08:.025);
   if(m['captured']!=null)score+=widget.level==1?.2:.8;
   if((m['san'] as String).contains('+'))score+=widget.level>=3?.5:.15;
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
  final whiteTurn=game.turn==chess.WHITE;
  return Scaffold(appBar:AppBar(backgroundColor:bg,title:const Text('KING RAKA',style:TextStyle(color:gold,fontWeight:FontWeight.w900,letterSpacing:2,fontSize:16)),leading:IconButton(icon:const Icon(Icons.arrow_back),onPressed:()=>Navigator.pop(context)),actions:[IconButton(tooltip:'Restart',onPressed:restart,icon:const Icon(Icons.refresh_rounded,color:gold))]),
   body:SafeArea(child:LayoutBuilder(builder:(context,box){
    final boardSize=min(box.maxWidth-24,box.maxHeight-190).clamp(260.0,560.0).toDouble();
    return SingleChildScrollView(padding:const EdgeInsets.fromLTRB(12,8,12,20),child:Center(child:SizedBox(width:boardSize,child:Column(children:[
     playerBar('BLACK',widget.vsBot?'KING RAKA BOT · '+['','BEGINNER','INTERMEDIATE','ADVANCED','MASTER'][widget.level]:'PLAYER 2',!whiteTurn,true),
     const SizedBox(height:10),board(boardSize),const SizedBox(height:10),playerBar('WHITE','PLAYER 1',whiteTurn,false),const SizedBox(height:14),
     Container(width:double.infinity,padding:const EdgeInsets.symmetric(horizontal:16,vertical:13),decoration:BoxDecoration(color:panel,borderRadius:BorderRadius.circular(14),border:Border.all(color:gold.withOpacity(.18))),child:Row(children:[
      Icon(finished?Icons.flag_rounded:Icons.circle,size:12,color:finished?gold:(game.in_check?Colors.redAccent:Colors.greenAccent)),const SizedBox(width:10),
      Expanded(child:Text(botThinking?'KING RAKA BOT IS THINKING…':status,style:const TextStyle(fontSize:11,fontWeight:FontWeight.w800,letterSpacing:.6))),
      if(widget.vsBot)Text('LV '+widget.level.toString(),style:const TextStyle(color:gold,fontWeight:FontWeight.w900,fontSize:11)),
     ])),
     const SizedBox(height:12),Row(children:[
      Expanded(child:OutlinedButton.icon(onPressed:previousFens.isEmpty||botThinking?null:undo,icon:const Icon(Icons.undo),label:const Text('UNDO'))),
      const SizedBox(width:10),Expanded(child:FilledButton.icon(style:FilledButton.styleFrom(backgroundColor:gold,foregroundColor:bg),onPressed:restart,icon:const Icon(Icons.restart_alt),label:const Text('NEW GAME'))),
     ]),
     const SizedBox(height:12),Text('KING RAKA · PLAY ANYTIME, EVEN OFFLINE',style:TextStyle(fontSize:9,letterSpacing:1.1,color:Colors.white.withOpacity(.35))),
    ]))));
   })),
  );
 }
 Widget playerBar(String name,String detail,bool active,bool top)=>Container(padding:const EdgeInsets.symmetric(horizontal:13,vertical:10),decoration:BoxDecoration(color:active?gold.withOpacity(.13):panel,borderRadius:BorderRadius.circular(12),border:Border.all(color:active?gold.withOpacity(.7):Colors.white.withOpacity(.05))),child:Row(children:[
  CircleAvatar(radius:15,backgroundColor:top?const Color(0xFF29323B):cream,child:Icon(Icons.person,size:17,color:top?Colors.white:bg)),const SizedBox(width:10),
  Expanded(child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[Text(name,style:TextStyle(fontWeight:FontWeight.w900,fontSize:11,color:active?gold:Colors.white)),Text(detail,style:TextStyle(fontSize:9,color:Colors.white.withOpacity(.48)))])),
  if(active)const Icon(Icons.play_arrow_rounded,color:gold),
 ]));
 Widget board(double size){
  final cell=size/8;
  return Container(padding:const EdgeInsets.all(3),decoration:BoxDecoration(border:Border.all(color:gold,width:2),borderRadius:BorderRadius.circular(5),boxShadow:[BoxShadow(color:Colors.black.withOpacity(.35),blurRadius:18,offset:const Offset(0,8))]),child:Column(children:List.generate(8,(r)=>Row(children:List.generate(8,(f){
   final sq=String.fromCharCode(97+f)+(8-r).toString(),piece=pieceAt(sq);final light=(r+f).isEven;
   final isSelected=selected==sq,target=destinations.any((m)=>m['to']==sq),last=lastFrom==sq||lastTo==sq,whitePiece=piece!=null&&piece==piece.toUpperCase();
   return GestureDetector(onTap:()=>tapSquare(sq),child:Container(width:cell,height:cell,color:isSelected?gold:last?const Color(0xFFD9C16C):light?cream:brown,child:Stack(alignment:Alignment.center,children:[
    if(target)Container(width:piece==null?cell*.24:cell*.82,height:piece==null?cell*.24:cell*.82,decoration:BoxDecoration(shape:BoxShape.circle,color:piece==null?const Color(0x990B3928):Colors.transparent,border:piece==null?null:Border.all(color:const Color(0xAA0B3928),width:3))),
    if(piece!=null)Text(glyph[piece]??'',style:TextStyle(fontSize:cell*.76,height:1,color:whitePiece?Colors.white:const Color(0xFF171717),shadows:[Shadow(color:whitePiece?Colors.black87:Colors.white54,blurRadius:1,offset:const Offset(1,1))])),
    if(f==0)Positioned(left:3,top:2,child:Text((8-r).toString(),style:TextStyle(fontSize:8,fontWeight:FontWeight.bold,color:light?brown:cream))),
    if(r==7)Positioned(right:3,bottom:1,child:Text(String.fromCharCode(97+f),style:TextStyle(fontSize:8,fontWeight:FontWeight.bold,color:light?brown:cream))),
   ])));
  })))));
 }
}
