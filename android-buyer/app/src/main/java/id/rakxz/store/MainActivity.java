package id.rakxz.store;

import android.app.Activity;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.content.SharedPreferences;
import android.content.Intent;
import android.net.Uri;
import android.graphics.Color;
import android.graphics.Typeface;
import android.view.Gravity;
import android.view.View;
import android.view.inputmethod.InputMethodManager;
import android.content.Context;
import android.widget.*;
import android.graphics.drawable.ColorDrawable;
import org.json.JSONObject;
import org.json.JSONArray;
import java.net.HttpURLConnection;
import java.net.URL;
import java.io.*;
import android.util.Base64;
import android.database.Cursor;
import android.provider.OpenableColumns;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class MainActivity extends Activity {
    private static final String BASE = "https://rakxzstore.web.id";
    private static final int BG=0xFFEAF2FF, PANEL=0xFFFFFFFF, RED=0xFF2563EB, YELLOW=0xFF38BDF8, INK=0xFF0B1220, MUTED=0xFF64748B, LINE=0xFFCBD5E1;
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private SharedPreferences prefs;
    private String accessToken="", refreshToken="";
    private LinearLayout root, content, header;
    private TextView message, menuButton, balanceChip;
    private PopupWindow buyerMenu;
    private String currentPage = "LOGIN";
    private EditText identityInput, passwordInput;
    private JSONObject dashboard;
    private String resetIdentity="";
    private final Handler chatHandler = new Handler(Looper.getMainLooper());
    private final java.util.HashSet<String> chatMessageIds = new java.util.HashSet<>();
    private String activeChatId = "";
    private LinearLayout chatMessagesBox;
    private EditText chatComposer;
    private TextView chatStatus;
    private static final int CHAT_FILE_PICKER = 7412;
    private final Runnable chatPoll = new Runnable() { public void run() { if ("LIVE CHAT".equals(currentPage) && !activeChatId.isEmpty()) { loadChatMessages(); chatHandler.postDelayed(this, 3000); } } };

    @Override public void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().setStatusBarColor(BG); getWindow().setNavigationBarColor(BG);
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        prefs=getSharedPreferences("rakxz_buyer",MODE_PRIVATE);
        accessToken=prefs.getString("access",""); refreshToken=prefs.getString("refresh","");
        handleOAuthIntent(getIntent());
        accessToken=prefs.getString("access","");
        refreshToken=prefs.getString("refresh","");
        if(accessToken.isEmpty()) showLogin(); else loadDashboard();
    }

    private void base(String title) {
        currentPage=title;
        root=new LinearLayout(this); root.setOrientation(LinearLayout.VERTICAL);
        android.graphics.drawable.GradientDrawable pageBg=new android.graphics.drawable.GradientDrawable(android.graphics.drawable.GradientDrawable.Orientation.TOP_BOTTOM,new int[]{0xFFEAF2FF,0xFFF8FBFF});
        root.setBackground(pageBg);
        header=new LinearLayout(this); header.setGravity(Gravity.CENTER_VERTICAL);
        header.setPadding(dp(14),dp(9),dp(14),dp(9)); header.setBackgroundColor(PANEL); header.setElevation(dp(4));
        if(!accessToken.isEmpty()){
            menuButton=text("☰",24,RED,true);menuButton.setGravity(Gravity.CENTER);menuButton.setBackground(makeShape(0xFFEFF6FF,0xFFBFDBFE,12));
            header.addView(menuButton,new LinearLayout.LayoutParams(dp(42),dp(42)));
            menuButton.setOnClickListener(v->openBuyerMenu());
        } else {
            ImageView logo=new ImageView(this);logo.setImageResource(R.drawable.rakxz_app_icon);logo.setScaleType(ImageView.ScaleType.CENTER_CROP);header.addView(logo,new LinearLayout.LayoutParams(dp(42),dp(42)));
        }
        LinearLayout brandWrap=new LinearLayout(this);brandWrap.setOrientation(LinearLayout.VERTICAL);brandWrap.setPadding(dp(10),0,0,0);
        TextView brand=text("RAKXZ STORE",16,INK,true);brand.setLetterSpacing(.04f);
        TextView sub=text(accessToken.isEmpty()?"DIGITAL STORE":"BUYER AREA",9,MUTED,true);sub.setLetterSpacing(.12f);
        brandWrap.addView(brand);brandWrap.addView(sub);
        header.addView(brandWrap,new LinearLayout.LayoutParams(0,-2,1));
        if(!accessToken.isEmpty()){
            balanceChip=text("Saldo: "+rupiah(dashboard==null?0:dashboard.optDouble("balance",0)),10,Color.WHITE,true);
            balanceChip.setGravity(Gravity.CENTER);balanceChip.setPadding(dp(10),dp(10),dp(10),dp(10));balanceChip.setBackground(makeShape(INK,RED,11));
            header.addView(balanceChip);
            TextView profile=text("♙",21,RED,true);profile.setGravity(Gravity.CENTER);profile.setBackground(makeShape(0xFFEFF6FF,0xFFBFDBFE,11));
            LinearLayout.LayoutParams pp=new LinearLayout.LayoutParams(dp(40),dp(40));pp.leftMargin=dp(8);header.addView(profile,pp);profile.setOnClickListener(v->showProfile());
        }else{
            TextView tag=text(title,10,RED,true);tag.setGravity(Gravity.CENTER);tag.setPadding(dp(10),dp(8),dp(10),dp(8));tag.setBackground(makeShape(0xFFEFF6FF,0xFFBFDBFE,30));header.addView(tag);
        }
        root.addView(header,new LinearLayout.LayoutParams(-1,dp(62)));
        ScrollView scroll=new ScrollView(this);scroll.setFillViewport(true);scroll.setClipToPadding(false);
        content=new LinearLayout(this);content.setOrientation(LinearLayout.VERTICAL);content.setPadding(dp(16),dp(20),dp(16),dp(30));
        scroll.addView(content);root.addView(scroll,new LinearLayout.LayoutParams(-1,0,1));
        message=text("",12,RED,true);message.setPadding(dp(16),dp(7),dp(16),dp(10));root.addView(message);
        setContentView(root);
        content.setAlpha(0f);content.setTranslationY(dp(8));content.animate().alpha(1f).translationY(0).setDuration(230).start();
    }
    private void openBuyerMenu(){
        if(buyerMenu!=null&&buyerMenu.isShowing()){buyerMenu.dismiss();return;}
        LinearLayout menu=new LinearLayout(this);menu.setOrientation(LinearLayout.VERTICAL);menu.setPadding(dp(12),dp(12),dp(12),dp(12));
        menu.setBackground(makeShape(Color.WHITE,LINE,18));menu.setElevation(dp(12));
        TextView heading=text("MENU BUYER",11,MUTED,true);heading.setPadding(dp(10),dp(8),dp(10),dp(12));menu.addView(heading);
        addMenuItem(menu,"▦","Dashboard",()->loadDashboard());
        addMenuItem(menu,"▣","Belanja Produk",()->showStore());
        addMenuItem(menu,"♙","Profil",()->showProfile());
        addMenuItem(menu,"▤","Riwayat Order",()->loadHistory());
        addMenuItem(menu,"▱","Deposit Saldo",()->showDeposit());
        addMenuItem(menu,"▤","Riwayat Deposit",()->showDepositHistory());
        addMenuItem(menu,"◉","Live Chat",()->openNativeChat());
        addMenuItem(menu,"◉","Saluran WhatsApp",()->startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse("https://whatsapp.com/channel/0029VbCHbd59RZAaf1rMhX2v"))));
        addMenuItem(menu,"➤","Contact Telegram",()->startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse("https://t.me/rakxzstr"))));
        View divider=new View(this);divider.setBackgroundColor(LINE);menu.addView(divider,new LinearLayout.LayoutParams(-1,dp(1)));
        addMenuItem(menu,"⇥","Keluar Akun",()->{prefs.edit().clear().apply();accessToken="";refreshToken="";showLogin();});
        buyerMenu=new PopupWindow(menu,dp(286),-2,true);buyerMenu.setBackgroundDrawable(new ColorDrawable(Color.TRANSPARENT));buyerMenu.setOutsideTouchable(true);buyerMenu.setElevation(dp(15));buyerMenu.setAnimationStyle(android.R.style.Animation_Dialog);buyerMenu.showAtLocation(root,Gravity.TOP|Gravity.LEFT,dp(12),dp(68));
    }
    private void addMenuItem(LinearLayout menu,String glyph,String label,Runnable action){
        LinearLayout item=new LinearLayout(this);item.setGravity(Gravity.CENTER_VERTICAL);item.setPadding(dp(10),dp(11),dp(10),dp(11));item.setBackground(makeShape(0xFFEFF6FF,0xFFD7E5FA,12));
        TextView ico=text(glyph,19,RED,true);ico.setGravity(Gravity.CENTER);item.addView(ico,new LinearLayout.LayoutParams(dp(34),dp(34)));
        TextView title=text(label,13,INK,true);title.setPadding(dp(12),0,0,0);item.addView(title);
        LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-1,-2);p.bottomMargin=dp(8);menu.addView(item,p);
        item.setOnClickListener(v->{if(buyerMenu!=null)buyerMenu.dismiss();action.run();});
    }
    private void showDepositHistory(){
        work("Memuat riwayat deposit...",new Task(){public JSONObject run()throws Exception{return request("/api/wallet-deposit-history","GET",null,true);}public void done(JSONObject r){
            base("RIWAYAT DEPOSIT");JSONArray arr=r.optJSONArray("deposits");
            if(arr==null||arr.length()==0)card(text("Belum ada riwayat deposit.",14,MUTED,false));
            else for(int i=0;i<arr.length();i++){JSONObject d=arr.optJSONObject(i);if(d!=null)card(text("Deposit "+rupiah(d.optDouble("amount"))+"\\nStatus: "+d.optString("status")+"\\nTanggal: "+d.optString("created_at"),13,INK,false));}
        }});
    }

    // LIVE CHAT NATIF menggunakan endpoint resmi website.
    private void openNativeChat() {
        chatHandler.removeCallbacks(chatPoll);
        activeChatId = "";
        chatMessageIds.clear();
        base("LIVE CHAT");
        pageBack("Kembali ke Dashboard", () -> loadDashboard());
        card(text("Live Chat", 22, INK, true));
        card(text("Layanan bantuan RAKXZ STORE", 12, MUTED, false));
        chatStatus = text("Menghubungkan ke percakapan akun kamu...", 12, MUTED, true);
        card(chatStatus);
        chatMessagesBox = new LinearLayout(this);
        chatMessagesBox.setOrientation(LinearLayout.VERTICAL);
        chatMessagesBox.setPadding(dp(10), dp(12), dp(10), dp(12));
        chatMessagesBox.setBackground(makeShape(Color.WHITE, LINE, 16));
        LinearLayout.LayoutParams mp = new LinearLayout.LayoutParams(-1, -2);
        mp.bottomMargin = dp(12);
        content.addView(chatMessagesBox, mp);
        LinearLayout compose = new LinearLayout(this);
        compose.setGravity(Gravity.CENTER_VERTICAL);
        compose.setPadding(dp(8), dp(7), dp(8), dp(7));
        compose.setBackground(makeShape(Color.WHITE, 0xFFaeb8ed, 20));
        chatComposer = field("Tulis pesan", false);
        chatComposer.setSingleLine(true);
        chatComposer.setBackgroundColor(Color.TRANSPARENT);
        chatComposer.setElevation(0);
        compose.addView(chatComposer, new LinearLayout.LayoutParams(0, dp(48), 1));
        Button attach = secondaryButton("＋", () -> chooseChatFile());
        compose.addView(attach, new LinearLayout.LayoutParams(dp(48), dp(48)));
        Button send = button("Kirim", () -> sendNativeChatMessage());
        LinearLayout.LayoutParams sendP = new LinearLayout.LayoutParams(-2, dp(48));
        sendP.leftMargin = dp(6);
        compose.addView(send, sendP);
        content.addView(compose);
        card(text("Lampiran maksimal 4 MB. Pesan diperbarui otomatis setiap 3 detik.", 10, MUTED, false));
        work("Menghubungkan Live Chat...", new Task() {
            public JSONObject run() throws Exception { return request("/api/chat-start", "POST", new JSONObject(), true); }
            public void done(JSONObject r) {
                activeChatId = r.optString("chatId", "");
                if (activeChatId.isEmpty()) { showMsg("ID percakapan tidak ditemukan."); return; }
                loadChatMessages();
                chatHandler.removeCallbacks(chatPoll);
                chatHandler.postDelayed(chatPoll, 3000);
            }
        });
    }

    private void loadChatMessages() {
        final String chatId = activeChatId;
        if (chatId.isEmpty() || chatMessagesBox == null) return;
        io.execute(() -> {
            try {
                JSONObject result = request("/api/chat-messages?chatId=" + Uri.encode(chatId), "GET", null, true);
                JSONArray messages = result.optJSONArray("messages");
                runOnUiThread(() -> {
                    if (!"LIVE CHAT".equals(currentPage) || !chatId.equals(activeChatId) || messages == null) return;
                    for (int i = 0; i < messages.length(); i++) {
                        JSONObject item = messages.optJSONObject(i);
                        if (item == null) continue;
                        String id = item.optString("id", "");
                        if (id.isEmpty() || chatMessageIds.contains(id)) continue;
                        chatMessageIds.add(id);
                        addNativeChatBubble(item);
                    }
                    if (chatStatus != null) chatStatus.setText("Terhubung dengan admin");
                });
            } catch (Exception e) {
                runOnUiThread(() -> { if (chatStatus != null) chatStatus.setText("Menghubungkan kembali..."); });
            }
        });
    }

    private void addNativeChatBubble(JSONObject item) {
        boolean admin = "admin".equalsIgnoreCase(item.optString("sender"));
        LinearLayout bubble = new LinearLayout(this);
        bubble.setOrientation(LinearLayout.VERTICAL);
        bubble.setPadding(dp(12), dp(10), dp(12), dp(8));
        bubble.setBackground(makeShape(admin ? 0xFFF1F5F9 : 0xFFFFE7A3, admin ? LINE : 0xFFFFD36A, 14));
        bubble.addView(text(admin ? "ADMIN" : "KAMU", 9, MUTED, true));
        if ("file".equals(item.optString("message_type"))) {
            TextView file = text("📎 " + item.optString("file_name", "Lampiran"), 13, RED, true);
            bubble.addView(file);
            file.setOnClickListener(v -> openNativeChatFile(item.optString("id", "")));
        } else {
            bubble.addView(text(item.optString("message", ""), 14, INK, false));
        }
        String created = item.optString("created_at", "");
        bubble.addView(text(created.isEmpty() ? "" : created.replace("T", " ").replace("Z", ""), 9, MUTED, false));
        LinearLayout row = new LinearLayout(this);
        row.setGravity(admin ? Gravity.LEFT : Gravity.RIGHT);
        row.addView(bubble, new LinearLayout.LayoutParams(-2, -2));
        LinearLayout.LayoutParams rp = new LinearLayout.LayoutParams(-1, -2);
        rp.bottomMargin = dp(9);
        chatMessagesBox.addView(row, rp);
    }

    private void sendNativeChatMessage() {
        if (activeChatId.isEmpty() || chatComposer == null) return;
        String value = chatComposer.getText().toString().trim();
        if (value.isEmpty()) return;
        if (value.length() > 4000) { showMsg("Pesan maksimal 4000 karakter."); return; }
        JSONObject body = new JSONObject();
        try { body.put("chatId", activeChatId); body.put("message", value); } catch (Exception ignored) {}
        chatComposer.setEnabled(false);
        work("Mengirim pesan...", new Task() {
            public JSONObject run() throws Exception { return request("/api/chat-messages", "POST", body, true); }
            public void done(JSONObject r) {
                if (chatComposer != null) { chatComposer.setText(""); chatComposer.setEnabled(true); }
                loadChatMessages();
            }
        });
    }

    private void chooseChatFile() {
        Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
        intent.setType("*/*");
        intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"image/jpeg","image/png","image/webp","image/gif","application/pdf","text/plain","application/zip","application/vnd.openxmlformats-officedocument.wordprocessingml.document","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
        startActivityForResult(Intent.createChooser(intent, "Pilih foto atau file"), CHAT_FILE_PICKER);
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != CHAT_FILE_PICKER || resultCode != RESULT_OK || data == null || data.getData() == null) return;
        Uri uri = data.getData();
        io.execute(() -> {
            try {
                String mime = getContentResolver().getType(uri);
                if (mime == null) mime = "application/octet-stream";
                String name = "file";
                try (Cursor cursor = getContentResolver().query(uri, null, null, null, null)) {
                    if (cursor != null && cursor.moveToFirst()) {
                        int index = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                        if (index >= 0) name = cursor.getString(index);
                    }
                }
                byte[] bytes;
                try (InputStream in = getContentResolver().openInputStream(uri); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                    if (in == null) throw new Exception("File tidak dapat dibaca.");
                    byte[] buf = new byte[8192]; int n;
                    while ((n = in.read(buf)) != -1) {
                        out.write(buf, 0, n);
                        if (out.size() > 4 * 1024 * 1024) throw new Exception("Ukuran file maksimal 4 MB.");
                    }
                    bytes = out.toByteArray();
                }
                JSONObject body = new JSONObject();
                body.put("chatId", activeChatId);
                body.put("fileName", name);
                body.put("fileType", mime);
                body.put("fileData", "data:" + mime + ";base64," + Base64.encodeToString(bytes, Base64.NO_WRAP));
                request("/api/chat-upload", "POST", body, true);
                runOnUiThread(() -> { showMsg("File berhasil dikirim."); loadChatMessages(); });
            } catch (Exception e) {
                runOnUiThread(() -> showMsg(e.getMessage() == null ? "Gagal mengirim file." : e.getMessage()));
            }
        });
    }

    private void openNativeChatFile(String messageId) {
        if (activeChatId.isEmpty() || messageId.isEmpty()) return;
        work("Membuka lampiran...", new Task() {
            public JSONObject run() throws Exception {
                return request("/api/chat-file?chatId=" + Uri.encode(activeChatId) + "&messageId=" + Uri.encode(messageId), "GET", null, true);
            }
            public void done(JSONObject r) {
                String url = r.optString("url", "");
                if (!url.isEmpty()) startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                else showMsg("Tautan lampiran tidak tersedia.");
            }
        });
    }

    @Override protected void onDestroy() { chatHandler.removeCallbacks(chatPoll); io.shutdown(); super.onDestroy(); }
    private int dp(int v){return (int)(v*getResources().getDisplayMetrics().density+0.5f);}
    private TextView text(String s,int size,int color,boolean bold){TextView t=new TextView(this);t.setText(s);t.setTextSize(size);t.setTextColor(color);if(bold)t.setTypeface(null,Typeface.BOLD);return t;}
    private EditText field(String hint,boolean secret){EditText e=new EditText(this);e.setSingleLine(true);e.setTextSize(14);e.setHint(hint);e.setTextColor(INK);e.setHintTextColor(0xFF94A3B8);e.setBackground(makeShape(0xFFF8FAFC,LINE,13));e.setPadding(dp(15),dp(13),dp(15),dp(13));e.setElevation(dp(1));if(secret)e.setInputType(129);return e;}
    private void gap(int h){View v=new View(this);content.addView(v,new LinearLayout.LayoutParams(1,dp(h)));}
    private android.graphics.drawable.GradientDrawable makeShape(int color,int stroke,int radius){android.graphics.drawable.GradientDrawable d=new android.graphics.drawable.GradientDrawable();d.setColor(color);d.setCornerRadius(dp(radius));d.setStroke(dp(1),stroke);return d;}
    private void card(View v){LinearLayout box=new LinearLayout(this);box.setOrientation(LinearLayout.VERTICAL);box.setPadding(dp(18),dp(17),dp(18),dp(17));box.setBackground(makeShape(PANEL,0xFFCBD5E1,18));box.setElevation(dp(3));LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-1,-2);p.bottomMargin=dp(14);content.addView(box,p);box.addView(v);}
    private Button button(String label,Runnable action){Button b=new Button(this);b.setText(label);b.setTextColor(Color.WHITE);b.setAllCaps(false);b.setTypeface(null,Typeface.BOLD);b.setTextSize(14);android.graphics.drawable.GradientDrawable bg=new android.graphics.drawable.GradientDrawable(android.graphics.drawable.GradientDrawable.Orientation.LEFT_RIGHT,new int[]{0xFF2563EB,0xFF1D4ED8});bg.setCornerRadius(dp(12));bg.setStroke(dp(1),0xFF1D4ED8);b.setBackground(bg);b.setPadding(dp(15),dp(11),dp(15),dp(11));b.setMinHeight(dp(48));b.setElevation(dp(3));b.setOnClickListener(v->{v.animate().scaleX(.975f).scaleY(.975f).setDuration(90).withEndAction(()->v.animate().scaleX(1f).scaleY(1f).setDuration(110).start()).start();action.run();});return b;}
    private Button secondaryButton(String label,Runnable action){
        Button b=new Button(this);b.setText(label);b.setTextColor(RED);b.setAllCaps(false);b.setTypeface(null,Typeface.BOLD);b.setTextSize(13);
        b.setBackground(makeShape(Color.WHITE,0xFFBFDBFE,12));b.setPadding(dp(14),dp(10),dp(14),dp(10));b.setMinHeight(dp(46));b.setElevation(dp(2));
        b.setOnClickListener(v->{v.animate().scaleX(.96f).scaleY(.96f).setDuration(80).withEndAction(()->{v.animate().scaleX(1f).scaleY(1f).setDuration(100).start();action.run();}).start();});return b;
    }
    private void showMsg(String s){
        runOnUiThread(()->{
            if(message!=null) message.setText(s);
            else Toast.makeText(MainActivity.this,s,Toast.LENGTH_LONG).show();
        });
    }
    private JSONObject request(String path,String method,JSONObject body,boolean auth)throws Exception{
        HttpURLConnection c=(HttpURLConnection)new URL(BASE+path).openConnection();c.setRequestMethod(method);c.setConnectTimeout(15000);c.setReadTimeout(20000);c.setRequestProperty("Accept","application/json");
        if(auth&&!accessToken.isEmpty())c.setRequestProperty("Authorization","Bearer "+accessToken);
        if(body!=null){c.setDoOutput(true);c.setRequestProperty("Content-Type","application/json");try(OutputStream o=c.getOutputStream()){o.write(body.toString().getBytes("UTF-8"));}}
        int code=c.getResponseCode();InputStream in=code>=400?c.getErrorStream():c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream();if(in!=null){byte[] buf=new byte[4096];int n;while((n=in.read(buf))!=-1)out.write(buf,0,n);}
        c.disconnect();JSONObject result=new JSONObject(out.toString("UTF-8"));if(code<200||code>=300)throw new Exception(result.optString("error","Permintaan gagal ("+code+")"));return result;
    }
    private void work(String loading,Task task){showMsg(loading);io.execute(()->{try{JSONObject r=task.run();runOnUiThread(()->{message.setText("");task.done(r);});}catch(Exception e){showMsg(e.getMessage()==null?"Koneksi bermasalah.":e.getMessage());}});}
    interface Task{JSONObject run()throws Exception;void done(JSONObject r);}
    private void saveSession(JSONObject session){accessToken=session.optString("access_token","");refreshToken=session.optString("refresh_token","");prefs.edit().putString("access",accessToken).putString("refresh",refreshToken).apply();}
    private void showLogin(){
        base("LOGIN"); gap(20);
        TextView hero=text("Belanja digital\njadi lebih mudah.",27,INK,true);hero.setLineSpacing(dp(3),1f);card(hero);card(text("⚡  PRODUK DIGITAL  •  CEPAT  •  PRAKTIS",11,RED,true));
        identityInput=field("Username atau email",false);card(identityInput);
        passwordInput=field("Password",true);card(passwordInput);
        content.addView(button("LOGIN",()->{
            String id=identityInput.getText().toString().trim(),pw=passwordInput.getText().toString();
            if(id.isEmpty()||pw.isEmpty()){showMsg("Username/email dan password wajib diisi.");return;}
            JSONObject body=new JSONObject();try{body.put("identity",id);body.put("password",pw);}catch(Exception ignored){}
            work("Memeriksa akun...",new Task(){public JSONObject run()throws Exception{return request("/api/buyer-login","POST",body,false);}public void done(JSONObject r){saveSession(r.optJSONObject("session"));loadDashboard();}});
        }));
        gap(4);content.addView(secondaryButton("Lupa sandi?",()->showForgotPassword()));
        gap(10);content.addView(secondaryButton("G  Lanjutkan dengan Google",()->startGoogleLogin()));
        gap(12);content.addView(secondaryButton("Daftar akun",()->showRegister()));
        gap(12);card(text("Akun dan transaksi terhubung dengan sistem resmi RAKXZ STORE.",13,MUTED,false));
    }
    private void showRegister(){
        base("DAFTAR");gap(10);
        EditText u=field("Username (3-24 karakter)",false), ph=field("Nomor handphone",false), em=field("Email",false), pw=field("Password (min. 8 karakter)",true), cp=field("Konfirmasi password",true);
        for(EditText e:new EditText[]{u,ph,em,pw,cp}){card(e);gap(4);}
        content.addView(button("BUAT AKUN",()->{
            if(!pw.getText().toString().equals(cp.getText().toString())){showMsg("Konfirmasi password tidak sama.");return;}
            JSONObject body=new JSONObject();try{body.put("username",u.getText().toString());body.put("phone",ph.getText().toString());body.put("email",em.getText().toString());body.put("password",pw.getText().toString());}catch(Exception ignored){}
            work("Mendaftarkan akun...",new Task(){public JSONObject run()throws Exception{return request("/api/buyer-register","POST",body,false);}public void done(JSONObject r){if(r.optJSONObject("session")!=null){saveSession(r.optJSONObject("session"));loadDashboard();}else showMsg("Pendaftaran berhasil. Silakan login.");}});
        }));
        gap(10);content.addView(secondaryButton("G  Daftar dengan Google",()->startGoogleLogin()));
        gap(10);content.addView(secondaryButton("Kembali ke Login",()->showLogin()));
    }
    private void loadDashboard(){
        work("Memuat akun...",new Task(){public JSONObject run()throws Exception{return request("/api/buyer-dashboard","GET",null,true);}public void done(JSONObject r){dashboard=r;showDashboard();}});
    }
    private String rupiah(double n){return "Rp"+String.format(new java.util.Locale("id","ID"),"%,.0f",n).replace(',','.');}
    private void showDashboard(){
        JSONObject user=dashboard.optJSONObject("user"),store=dashboard.optJSONObject("store");
        String name=user==null?"Buyer":user.optString("display_name",user.optString("username","Buyer"));
        base("DASHBOARD");
        TextView welcome=text("Halo, "+name+"!",25,INK,true);welcome.setPadding(0,0,0,dp(5));card(welcome);
        card(text("BUYER DASHBOARD\\n"+(user==null?"":user.optString("email","")),12,MUTED,true));
        LinearLayout balance=new LinearLayout(this);balance.setOrientation(LinearLayout.VERTICAL);balance.setPadding(dp(19),dp(18),dp(19),dp(18));
        balance.setBackground(makeShape(INK,0xFF2563EB,18));
        TextView label=text("SALDO KAMU",11,0xFFBFDBFE,true);balance.addView(label);
        TextView value=text(rupiah(dashboard.optDouble("balance",0)),27,Color.WHITE,true);value.setPadding(0,dp(8),0,dp(12));balance.addView(value);
        Button dep=button("+ Deposit Saldo",()->showDeposit());dep.setTextColor(INK);dep.setBackground(makeShape(Color.WHITE,Color.WHITE,11));balance.addView(dep);
        LinearLayout.LayoutParams bp=new LinearLayout.LayoutParams(-1,-2);bp.bottomMargin=dp(14);content.addView(balance,bp);
        LinearLayout stats=new LinearLayout(this);stats.setOrientation(LinearLayout.HORIZONTAL);
        LinearLayout stat1=new LinearLayout(this);stat1.setOrientation(LinearLayout.VERTICAL);stat1.setPadding(dp(14),dp(14),dp(14),dp(14));stat1.setBackground(makeShape(Color.WHITE,LINE,15));
        stat1.addView(text("TOTAL PESANAN",10,MUTED,true));stat1.addView(text(String.valueOf(dashboard.optInt("orderCount",0)),23,INK,true));
        LinearLayout stat2=new LinearLayout(this);stat2.setOrientation(LinearLayout.VERTICAL);stat2.setPadding(dp(14),dp(14),dp(14),dp(14));stat2.setBackground(makeShape(Color.WHITE,LINE,15));
        stat2.addView(text("STATUS TOKO",10,MUTED,true));stat2.addView(text(store!=null&&store.optBoolean("isOpen")?"BUKA":"TUTUP",19,RED,true));
        LinearLayout.LayoutParams sp=new LinearLayout.LayoutParams(0,-2,1);sp.rightMargin=dp(7);stats.addView(stat1,sp);LinearLayout.LayoutParams sp2=new LinearLayout.LayoutParams(0,-2,1);sp2.leftMargin=dp(7);stats.addView(stat2,sp2);
        LinearLayout.LayoutParams stp=new LinearLayout.LayoutParams(-1,-2);stp.bottomMargin=dp(20);content.addView(stats,stp);
        TextView menuTitle=text("Menu Buyer",20,INK,true);menuTitle.setPadding(0,0,0,dp(12));content.addView(menuTitle);
        addDashboardMenu("▣","Belanja Produk","Pilih produk SYAM dan NOKOS",()->showStore());
        addDashboardMenu("♙","Profil Akun","Kelola informasi akunmu",()->showProfile());
        addDashboardMenu("▤","Riwayat Order","Lihat status dan detail pesanan",()->loadHistory());
        addDashboardMenu("▱","Deposit Saldo","Isi saldo wallet akunmu",()->showDeposit());
        addDashboardMenu("▤","Riwayat Deposit","Lihat transaksi deposit",()->showDepositHistory());
        addDashboardMenu("◉","Live Chat","Hubungi admin RAKXZ STORE",()->openNativeChat());
        card(text(store!=null&&store.optBoolean("isOpen")?"● Toko sedang buka. Kamu bisa melakukan pemesanan.":"● Toko sedang tutup. Kamu tetap bisa melihat produk.",12,MUTED,true));
    }
    private void addDashboardMenu(String iconText,String title,String desc,Runnable action){
        LinearLayout item=new LinearLayout(this);item.setGravity(Gravity.CENTER_VERTICAL);item.setPadding(dp(13),dp(12),dp(13),dp(12));item.setBackground(makeShape(Color.WHITE,LINE,15));
        TextView ico=text(iconText,21,Color.WHITE,true);ico.setGravity(Gravity.CENTER);ico.setBackground(makeShape(RED,RED,12));item.addView(ico,new LinearLayout.LayoutParams(dp(43),dp(43)));
        LinearLayout copy=new LinearLayout(this);copy.setOrientation(LinearLayout.VERTICAL);copy.setPadding(dp(12),0,0,0);copy.addView(text(title,13,INK,true));copy.addView(text(desc,10,MUTED,false));item.addView(copy,new LinearLayout.LayoutParams(0,-2,1));item.addView(text("›",26,RED,true));
        LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-1,-2);p.bottomMargin=dp(10);content.addView(item,p);item.setElevation(dp(2));item.setOnClickListener(v->{v.animate().translationY(dp(-2)).setDuration(90).withEndAction(()->{v.setTranslationY(0);action.run();}).start();});
    }
    private void showStore(){
        base("TOKO");
        LinearLayout hero=new LinearLayout(this);hero.setOrientation(LinearLayout.VERTICAL);hero.setPadding(dp(20),dp(22),dp(20),dp(22));hero.setBackground(makeShape(Color.WHITE,0xFFBFDBFE,20));
        hero.addView(text("WELCOME TO RAKXZ STORE",10,RED,true));TextView h=text("DIGITAL STORE\\nRAKXZ",27,INK,true);h.setPadding(0,dp(8),0,dp(6));hero.addView(h);hero.addView(text("Temukan produk digital yang kamu butuhkan. Pilih kategori untuk melihat produk yang tersedia.",12,MUTED,false));
        LinearLayout.LayoutParams hp=new LinearLayout.LayoutParams(-1,-2);hp.bottomMargin=dp(15);content.addView(hero,hp);
        card(text("KATEGORI PRODUK\\nPilih Kategori     ● Tersedia",18,INK,true));
        addCategory("S","KATEGORI 01","SYAM","Lisensi dan akses akun SYAM",()->showSyamCatalog());
        addCategory("N","KATEGORI 02","NOKOS","NOKOS WhatsApp digital",()->showNokosCatalog());
        addCategory("WA","KATEGORI 03","SUNTIK SALURAN WHATSAPP","Layanan pengikut dan reactions saluran",()->showWhatsAppService());
        addCategory("⌕","ORDER","RIWAYAT ORDER","Periksa status pesananmu",()->loadHistory());
    }
    private void addCategory(String iconText,String number,String title,String desc,Runnable action){
        LinearLayout item=new LinearLayout(this);item.setGravity(Gravity.CENTER_VERTICAL);item.setPadding(dp(15),dp(15),dp(15),dp(15));item.setBackground(makeShape(Color.WHITE,0xFFBFDBFE,18));
        TextView ico=text(iconText,19,Color.WHITE,true);ico.setGravity(Gravity.CENTER);ico.setBackground(makeShape(RED,RED,14));item.addView(ico,new LinearLayout.LayoutParams(dp(50),dp(50)));
        LinearLayout words=new LinearLayout(this);words.setOrientation(LinearLayout.VERTICAL);words.setPadding(dp(12),0,0,0);words.addView(text(number,9,MUTED,true));words.addView(text(title,14,INK,true));words.addView(text(desc,10,MUTED,false));item.addView(words,new LinearLayout.LayoutParams(0,-2,1));item.addView(text("›",28,RED,true));
        LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-1,-2);p.bottomMargin=dp(12);content.addView(item,p);item.setElevation(dp(3));item.setOnClickListener(v->{v.animate().scaleX(.985f).scaleY(.985f).setDuration(90).withEndAction(()->{v.animate().scaleX(1).scaleY(1).setDuration(110).start();action.run();}).start();});
    }
    private void showWhatsAppService(){
        base("LAYANAN WHATSAPP");pageBack("Kembali ke kategori",()->showStore());
        card(text("LAYANAN WHATSAPP\\nSuntik Saluran WhatsApp",21,INK,true));
        card(text("Pilih layanan, masukkan tautan saluran, lalu tentukan jumlah sesuai batas pesanan.",12,MUTED,false));
        Spinner type=new Spinner(this);String[] types={"Suntik Pengikut Saluran","Suntik Reactions Saluran"};type.setAdapter(new ArrayAdapter<String>(this,android.R.layout.simple_spinner_dropdown_item,types));card(type);
        EditText link=field("https://whatsapp.com/channel/...",false);link.setInputType( android.text.InputType.TYPE_CLASS_TEXT | android.text.InputType.TYPE_TEXT_VARIATION_URI);card(text("LINK SALURAN",12,INK,true));card(link);
        EditText quantity=field("Masukkan jumlah",false);quantity.setInputType(2);card(text("JUMLAH",12,INK,true));card(quantity);
        EditText emoji=field("Request emoji (khusus reactions)",false);card(emoji);
        TextView limits=text("MIN: 10 • MAX: 20.000",11,MUTED,true);content.addView(limits);
        TextView total=text("Total Harga: Rp0",20,RED,true);total.setPadding(0,dp(14),0,dp(14));content.addView(total);
        Runnable calculate=()->{
            boolean reactions=type.getSelectedItemPosition()==1;int min=reactions?1:10,max=reactions?10000:20000,unit=reactions?80:75;
            int q=0;try{q=Integer.parseInt(quantity.getText().toString());}catch(Exception ignored){}
            limits.setText("MIN: "+min+" • MAX: "+String.format(java.util.Locale.US,"%,d",max));
            total.setText("Total Harga: "+rupiah(q>=min&&q<=max?q*unit:0));
            emoji.setVisibility(reactions?View.VISIBLE:View.GONE);
        };
        type.setOnItemSelectedListener(new android.widget.AdapterView.OnItemSelectedListener(){public void onItemSelected(android.widget.AdapterView<?> p,View v,int pos,long id){calculate.run();}public void onNothingSelected(android.widget.AdapterView<?> p){}});
        quantity.addTextChangedListener(new android.text.TextWatcher(){public void beforeTextChanged(CharSequence c,int st,int count,int after){}public void onTextChanged(CharSequence c,int st,int before,int count){calculate.run();}public void afterTextChanged(android.text.Editable e){}});
        content.addView(button("LIHAT CONTOH LINK SALURAN",()->new android.app.AlertDialog.Builder(this).setTitle("Contoh Link Saluran").setMessage("https://whatsapp.com/channel/XXXXXXXXXX\\n\\nUntuk layanan reactions, masukkan link chat saluran dan isi request emoji.").setPositiveButton("Tutup",null).show()));
        content.addView(button("BAYAR",()->{
            boolean reactions=type.getSelectedItemPosition()==1;String service=reactions?"reactions":"followers";String channel=link.getText().toString().trim();String em=emoji.getText().toString().trim();int q;
            try{q=Integer.parseInt(quantity.getText().toString());}catch(Exception ex){showMsg("Jumlah pesanan tidak valid.");return;}
            int min=reactions?1:10,max=reactions?10000:20000;
            Uri parsed=Uri.parse(channel);
            if(!("http".equals(parsed.getScheme())||"https".equals(parsed.getScheme()))||!"whatsapp.com".equals(parsed.getHost())&&! "www.whatsapp.com".equals(parsed.getHost())||parsed.getPath()==null||!parsed.getPath().startsWith("/channel/")){showMsg("Masukkan link saluran WhatsApp yang valid.");return;}
            if(q<min||q>max){showMsg("Jumlah pesanan di luar batas.");return;}
            if(reactions&&em.isEmpty()){showMsg("Isi request emoji untuk layanan reactions.");return;}
            JSONObject body=new JSONObject();try{body.put("serviceType",service);body.put("channelLink",channel);body.put("quantity",q);body.put("emoji",em);}catch(Exception ignored){}
            work("Memeriksa saldo dan membuat pesanan...",new Task(){public JSONObject run()throws Exception{return request("/api/create-whatsapp-service-order","POST",body,true);}public void done(JSONObject r){
                String label=reactions?"Suntik Reactions Saluran":"Suntik Pengikut Saluran";
                base("ORDER BERHASIL");card(text("ORDER BERHASIL !!",22,RED,true));
                card(text("Kategori: SUNTIK SALURAN WHATSAPP\\nLayanan: "+label+"\\nJumlah Order: "+q+"\\nTotal Harga: "+rupiah(r.optDouble("total"))+"\\nLink Saluran: "+channel,13,INK,false));
                content.addView(button("KEMBALI KE TOKO",()->showStore()));content.addView(button("DASHBOARD",()->loadDashboard()));
            }});
        }));
    }
    private void showSyamCatalog(){
        base("SYAM");pageBack("Kembali ke halaman utama",()->showStore());
        card(text("KATEGORI PRODUK\\nLisensi akses SYAM",22,INK,true));
        addPlan("MEMBER 1 HARI","Rp3.000","Akses 1 hari",()->checkout("SYAM","Member 1 Hari"));
        addPlan("MEMBER 7 HARI","Rp15.000","Akses 7 hari",()->checkout("SYAM","Member 7 Hari"));
        addPlan("MEMBER 30 HARI","Rp25.000","Akses 30 hari",()->checkout("SYAM","Member 30 Hari"));
        addPlan("FULL UP","Rp40.000","Permanent / selamanya",()->checkout("SYAM","FULL UP (PERMANENT)"));
        LinearLayout custom=new LinearLayout(this);custom.setOrientation(LinearLayout.VERTICAL);custom.setPadding(dp(16),dp(16),dp(16),dp(16));custom.setBackground(makeShape(0xFFEFF6FF,0xFFBFDBFE,16));
        custom.addView(text("MEMBER CUSTOM",12,INK,true));TextView price=text("Rp3.000",22,RED,true);custom.addView(price);TextView days=text("1 hari",11,MUTED,false);custom.addView(days);
        SeekBar seek=new SeekBar(this);seek.setMax(29);seek.setProgress(0);seek.setProgressTintList(android.content.res.ColorStateList.valueOf(RED));custom.addView(seek);
        seek.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener(){public void onProgressChanged(SeekBar b,int p,boolean u){int d=p+1;price.setText(rupiah(d*3000));days.setText(d+" hari");}public void onStartTrackingTouch(SeekBar b){}public void onStopTrackingTouch(SeekBar b){}});
        custom.addView(button("PILIH CUSTOM",()->checkout("SYAM","Member Custom "+(seek.getProgress()+1)+" Hari")));LinearLayout.LayoutParams cp=new LinearLayout.LayoutParams(-1,-2);cp.bottomMargin=dp(14);content.addView(custom,cp);
    }
    private void showNokosCatalog(){
        base("NOKOS");pageBack("Kembali ke halaman utama",()->showStore());
        card(text("KATEGORI PRODUK\\nProduk NOKOS",22,INK,true));
        addPlan("NOKOS WHATSAPP INDONESIA","Rp5.000","NOKOS digital",()->checkout("NOKOS","Nokos Whatsapp Indonesia"));
        card(text("Tips NOKOS\\nPerhatikan keamanan akun dan ketentuan layanan.\\n01  Gunakan nomor sesuai ketentuan layanan.\\n02  Jaga keamanan kode verifikasi akun.\\n03  Aktifkan verifikasi dua langkah jika tersedia.\\n04  Jangan membagikan informasi login.\\n05  Hubungi admin jika mengalami kendala.",12,MUTED,false));
    }
    private void addPlan(String name,String price,String desc,Runnable action){
        LinearLayout p=new LinearLayout(this);p.setOrientation(LinearLayout.VERTICAL);p.setPadding(dp(16),dp(15),dp(16),dp(15));p.setBackground(makeShape(Color.WHITE,LINE,16));
        p.addView(text(name,11,INK,true));TextView money=text(price,23,RED,true);money.setPadding(0,dp(7),0,dp(4));p.addView(money);p.addView(text(desc,11,MUTED,false));
        LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(-1,-2);lp.bottomMargin=dp(12);content.addView(p,lp);p.setElevation(dp(3));p.setOnClickListener(v->{v.animate().scaleX(.985f).scaleY(.985f).setDuration(90).withEndAction(()->{v.animate().scaleX(1).scaleY(1).setDuration(110).start();action.run();}).start();});
    }
    private void pageBack(String label,Runnable action){Button back=new Button(this);back.setText("←  "+label);back.setTextColor(RED);back.setAllCaps(false);back.setBackground(makeShape(Color.WHITE,0xFFBFDBFE,12));LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-2,dp(44));p.bottomMargin=dp(12);content.addView(back,p);back.setOnClickListener(v->action.run());}
    private void checkout(String type,String choice){
        String license=choice.split(" — ")[0];String username="",password="";
        if(type.equals("SYAM")){
            EditText un=field("Username SYAM tanpa spasi",false),pw=field("Password SYAM",true);
            LinearLayout form=new LinearLayout(this);form.setOrientation(LinearLayout.VERTICAL);form.addView(un);form.addView(pw);
            new android.app.AlertDialog.Builder(this).setTitle("Data akun SYAM").setView(form).setNegativeButton("Batal",null).setPositiveButton("Lanjut", (d,w)->purchase(type,license,un.getText().toString(),pw.getText().toString())).show();
        }else purchase(type,license,"","");
    }
    private void purchase(String type,String license,String username,String password){
        try{JSONObject body=new JSONObject();body.put("orderId","RKZ-"+java.util.UUID.randomUUID().toString().replace("-","").substring(0,10).toUpperCase());body.put("product",type);body.put("license",license);if(type.equals("SYAM")){body.put("username",username);body.put("password",password);}
            work("Memproses pembelian...",new Task(){public JSONObject run()throws Exception{return request("/api/create-syam-invoice","POST",body,true);}public void done(JSONObject r){new android.app.AlertDialog.Builder(MainActivity.this).setTitle("Pembelian berhasil").setMessage("ID Order: "+r.optString("orderId")+"\nTotal: "+rupiah(r.optDouble("total"))+"\n"+r.optString("message")).setPositiveButton("OK",(d,w)->loadDashboard()).show();}});
        }catch(Exception e){showMsg("Data pesanan tidak valid.");}
    }
    private void loadHistory(){
        work("Memuat riwayat...",new Task(){public JSONObject run()throws Exception{return request("/api/order-history","GET",null,true);}public void done(JSONObject r){showHistory(r.optJSONArray("orders"));}});
    }
    private void showHistory(JSONArray orders){
        base("RIWAYAT ORDER");pageBack("Kembali ke dashboard",()->loadDashboard());
        card(text("RIWAYAT ORDER\\nSemua pesanan yang dibuat menggunakan akun ini.",19,INK,true));
        if(orders==null||orders.length()==0){card(text("Belum ada pesanan.",14,MUTED,false));return;}
        for(int i=0;i<orders.length();i++){JSONObject o=orders.optJSONObject(i);if(o==null)continue;LinearLayout box=new LinearLayout(this);box.setOrientation(LinearLayout.VERTICAL);box.setPadding(dp(15),dp(14),dp(15),dp(14));box.setBackground(makeShape(Color.WHITE,LINE,15));
            box.addView(text(o.optString("product"),16,INK,true));box.addView(text(o.optString("license"),12,MUTED,false));box.addView(text(rupiah(o.optDouble("price")),18,RED,true));box.addView(text("Status: "+o.optString("status"),12,RED,true));box.addView(text("Status Pembayaran: "+o.optString("payment_status","-"),11,MUTED,false));box.addView(text("ID: "+o.optString("order_id"),10,MUTED,false));
            if("SYAM".equalsIgnoreCase(o.optString("product"))){box.addView(text("Username: "+o.optString("username","-"),11,INK,false));boolean paid="paid".equalsIgnoreCase(o.optString("payment_status"));box.addView(text("Password: "+(paid?o.optString("request_password","Belum tersedia"):"Tidak tersedia"),11,INK,false));}
            if("NOKOS".equalsIgnoreCase(o.optString("product"))){box.addView(text("Nomor: "+o.optString("nokos_number","Belum tersedia")+"\\nKode: "+o.optString("nokos_code","Belum tersedia"),11,INK,false));}
            if("Ditolak".equalsIgnoreCase(o.optString("status"))&&!o.optString("rejection_reason").isEmpty())box.addView(text("Alasan penolakan: "+o.optString("rejection_reason"),11,RED,false));
            LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-1,-2);p.bottomMargin=dp(12);content.addView(box,p);box.setElevation(dp(2));}
    }
    private void showProfile(){
        work("Memuat profil...",new Task(){public JSONObject run()throws Exception{return request("/api/buyer-profile","GET",null,true);}public void done(JSONObject r){
            JSONObject p=r.optJSONObject("profile");base("PROFIL");
            card(text("PROFIL SAYA\\nKelola informasi akunmu",20,INK,true));
            String email=p==null?"":p.optString("email","");
            card(text("Email akun: "+email,12,MUTED,false));
            EditText name=field("Nama tampilan",false),phone=field("Nomor handphone",false);
            if(p!=null){name.setText(p.optString("display_name",""));phone.setText(p.optString("phone_number",""));}
            card(text("INFORMASI PROFIL",13,INK,true));card(name);card(phone);
            content.addView(button("SIMPAN PROFIL",()->{
                JSONObject body=new JSONObject();try{body.put("display_name",name.getText().toString().trim());body.put("phone_number",phone.getText().toString().trim());}catch(Exception ignored){}
                work("Menyimpan profil...",new Task(){public JSONObject run()throws Exception{return request("/api/buyer-profile","POST",body,true);}public void done(JSONObject x){showMsg("Profil berhasil diperbarui.");}});
            }));
            gap(12);content.addView(button("KEMBALI KE DASHBOARD",()->loadDashboard()));
        }});
    }
    private void showDeposit(){
        EditText amount=field("Nominal deposit (minimal Rp1.000)",false);amount.setInputType(2);
        new android.app.AlertDialog.Builder(this).setTitle("Deposit Wallet").setMessage("Pembayaran diproses melalui Dipayuk.").setView(amount).setNegativeButton("Batal",null).setPositiveButton("Buat Tagihan",(d,w)->{
            try{JSONObject body=new JSONObject();body.put("amount",Integer.parseInt(amount.getText().toString()));work("Membuat tagihan...",new Task(){public JSONObject run()throws Exception{return request("/api/create-wallet-deposit","POST",body,true);}public void done(JSONObject r){String url=r.optString("payUrl");new android.app.AlertDialog.Builder(MainActivity.this).setTitle("Tagihan dibuat").setMessage("Total: "+rupiah(r.optDouble("total"))+"\nLanjutkan pembayaran di halaman Dipayuk.").setPositiveButton("BAYAR",(dd,ww)->startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(url)))).setNegativeButton("Nanti",null).show();}});
            }catch(Exception e){showMsg("Nominal deposit tidak valid.");}
        }).show();
    }


    private void showForgotPassword(){
        base("PEMULIHAN AKUN");gap(10);
        card(text("Lupa Sandi?",23,INK,true));
        card(text("Masukkan email atau username akun. Kode OTP akan dikirim ke email yang terdaftar.",14,MUTED,false));
        EditText identity=field("Email atau username",false);card(identity);
        content.addView(button("KIRIM KODE OTP",()->{
            String value=identity.getText().toString().trim();
            if(value.isEmpty()){showMsg("Email atau username wajib diisi.");return;}
            if(value.length()>254){showMsg("Email atau username terlalu panjang.");return;}
            resetIdentity=value;
            JSONObject body=new JSONObject();try{body.put("identity",value);}catch(Exception ignored){}
            work("Mengirim kode OTP...",new Task(){public JSONObject run()throws Exception{return request("/api/password-reset-start","POST",body,false);}public void done(JSONObject r){showResetVerify();showMsg(r.optString("message","Jika akun ditemukan, kode verifikasi akan dikirim ke email terdaftar."));}});
        }));
        gap(10);content.addView(button("KEMBALI KE LOGIN",()->showLogin()));
    }
    private void showResetVerify(){
        base("VERIFIKASI OTP");gap(10);
        card(text("Verifikasi dan buat password baru",22,INK,true));
        card(text("Masukkan kode OTP yang dikirim ke email akun.",14,MUTED,false));
        EditText otp=field("Kode OTP 6–8 angka",false);otp.setInputType(2);card(otp);
        EditText pass=field("Password baru (8–128 karakter)",true);card(pass);
        EditText confirm=field("Konfirmasi password baru",true);card(confirm);
        content.addView(button("VERIFIKASI DAN UBAH PASSWORD",()->{
            String code=otp.getText().toString().trim(),password=pass.getText().toString(),again=confirm.getText().toString();
            if(!code.matches("[0-9]{6,8}")){showMsg("Kode OTP harus terdiri dari 6 sampai 8 angka.");return;}
            if(password.length()<8||password.length()>128){showMsg("Password harus 8 sampai 128 karakter.");return;}
            if(!password.equals(again)){showMsg("Konfirmasi password tidak sama.");return;}
            JSONObject body=new JSONObject();try{body.put("identity",resetIdentity);body.put("token",code);body.put("password",password);}catch(Exception ignored){}
            work("Memverifikasi kode OTP...",new Task(){public JSONObject run()throws Exception{return request("/api/password-reset-verify","POST",body,false);}public void done(JSONObject r){showLogin();showMsg("Password berhasil diubah. Silakan login kembali.");}});
        }));
        gap(10);content.addView(button("KIRIM ULANG KODE OTP",()->{
            JSONObject body=new JSONObject();try{body.put("identity",resetIdentity);}catch(Exception ignored){}
            work("Mengirim ulang kode OTP...",new Task(){public JSONObject run()throws Exception{return request("/api/password-reset-start","POST",body,false);}public void done(JSONObject r){showMsg(r.optString("message","Permintaan kode OTP diproses."));}});
        }));
        gap(10);content.addView(button("KEMBALI KE LOGIN",()->showLogin()));
    }

    private void startGoogleLogin(){
        try{
            String redirect=Uri.encode("rakxzstore://auth-callback");
            String key=Uri.encode("sb_publishable_Rt1sYChTip0MlAQfV2dWzQ_LbeeCMSH");
            String url="https://ngkfuwkycldpylgdpdis.supabase.co/auth/v1/authorize?provider=google&redirect_to="+redirect+"&apikey="+key;
            startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(url)));
        }catch(Exception e){showMsg("Tidak dapat membuka login Google.");}
    }
    private void handleOAuthIntent(Intent intent){
        if(intent==null||intent.getData()==null)return;
        Uri data=intent.getData();
        if(!"rakxzstore".equals(data.getScheme())||!"auth-callback".equals(data.getHost()))return;
        String fragment=data.getFragment();
        Uri tokens=Uri.parse("https://callback.local/?"+(fragment==null?"":fragment));
        String error=tokens.getQueryParameter("error_description");
        String access=tokens.getQueryParameter("access_token");
        String refresh=tokens.getQueryParameter("refresh_token");
        if(error!=null){showMsg("Login Google gagal: "+error);return;}
        if(access==null||refresh==null){showMsg("Sesi Google tidak lengkap. Silakan coba lagi.");return;}
        try{
            JSONObject session=new JSONObject();
            session.put("access_token",access);
            session.put("refresh_token",refresh);
            saveSession(session);
        }catch(Exception e){showMsg("Gagal menyimpan sesi Google.");}
    }
    @Override protected void onNewIntent(Intent intent){
        super.onNewIntent(intent);
        setIntent(intent);
        handleOAuthIntent(intent);
        if(!accessToken.isEmpty()) loadDashboard();
    }

    @Override public void onBackPressed(){if(!accessToken.isEmpty())loadDashboard();else super.onBackPressed();}
    @Override protected void onDestroy(){io.shutdownNow();super.onDestroy();}
}
