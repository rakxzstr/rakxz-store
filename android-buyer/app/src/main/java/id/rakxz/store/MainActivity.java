package id.rakxz.store;

import android.app.Activity;
import android.os.Bundle;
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
import org.json.JSONObject;
import org.json.JSONArray;
import java.net.HttpURLConnection;
import java.net.URL;
import java.io.*;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class MainActivity extends Activity {
    private static final String BASE = "https://rakxzstore.web.id";
    private static final int BG=0xFFEAF2FF, PANEL=0xFFFFFFFF, RED=0xFF2563EB, YELLOW=0xFF38BDF8, INK=0xFF0B1220, MUTED=0xFF64748B, LINE=0xFFCBD5E1;
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private SharedPreferences prefs;
    private String accessToken="", refreshToken="";
    private LinearLayout root, content, header;
    private TextView message;
    private EditText identityInput, passwordInput;
    private JSONObject dashboard;
    private String resetIdentity="";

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
        root=new LinearLayout(this); root.setOrientation(LinearLayout.VERTICAL);
        android.graphics.drawable.GradientDrawable pageBg=new android.graphics.drawable.GradientDrawable(android.graphics.drawable.GradientDrawable.Orientation.TOP_BOTTOM,new int[]{0xFFEAF2FF,0xFFF8FBFF});
        root.setBackground(pageBg);
        header=new LinearLayout(this); header.setGravity(Gravity.CENTER_VERTICAL);
        header.setPadding(dp(18),dp(14),dp(18),dp(14)); header.setBackgroundColor(PANEL); header.setElevation(dp(5));
        ImageView logo=new ImageView(this); logo.setImageResource(R.drawable.rakxz_app_icon); logo.setScaleType(ImageView.ScaleType.CENTER_CROP);
        logo.setBackground(makeShape(INK,INK,15)); logo.setClipToOutline(true);
        header.addView(logo,new LinearLayout.LayoutParams(dp(46),dp(46)));
        LinearLayout brandWrap=new LinearLayout(this); brandWrap.setOrientation(LinearLayout.VERTICAL); brandWrap.setPadding(dp(11),0,0,0);
        TextView brand=text("RAKXZ STORE",17,INK,true); brand.setLetterSpacing(.055f);
        TextView sub=text("DIGITAL STORE",9,MUTED,true); sub.setLetterSpacing(.16f);
        brandWrap.addView(brand); brandWrap.addView(sub);
        header.addView(brandWrap,new LinearLayout.LayoutParams(0,-2,1));
        TextView tag=text(title,10,RED,true); tag.setGravity(Gravity.CENTER); tag.setPadding(dp(12),dp(8),dp(12),dp(8));
        tag.setBackground(makeShape(0xFFEFF6FF,0xFFBFDBFE,30)); header.addView(tag);
        root.addView(header);
        ScrollView scroll=new ScrollView(this); scroll.setFillViewport(true); scroll.setClipToPadding(false);
        content=new LinearLayout(this); content.setOrientation(LinearLayout.VERTICAL); content.setPadding(dp(18),dp(22),dp(18),dp(30));
        scroll.addView(content); root.addView(scroll,new LinearLayout.LayoutParams(-1,0,1));
        message=text("",12,RED,true); message.setPadding(dp(18),dp(8),dp(18),dp(12)); root.addView(message);
        setContentView(root);
    }
    private int dp(int v){return (int)(v*getResources().getDisplayMetrics().density+0.5f);}
    private TextView text(String s,int size,int color,boolean bold){TextView t=new TextView(this);t.setText(s);t.setTextSize(size);t.setTextColor(color);if(bold)t.setTypeface(null,Typeface.BOLD);return t;}
    private EditText field(String hint,boolean secret){EditText e=new EditText(this);e.setSingleLine(true);e.setTextSize(14);e.setHint(hint);e.setTextColor(INK);e.setHintTextColor(0xFF94A3B8);e.setBackground(makeShape(0xFFF8FAFC,LINE,13));e.setPadding(dp(15),dp(13),dp(15),dp(13));e.setElevation(dp(1));if(secret)e.setInputType(129);return e;}
    private void gap(int h){View v=new View(this);content.addView(v,new LinearLayout.LayoutParams(1,dp(h)));}
    private android.graphics.drawable.GradientDrawable makeShape(int color,int stroke,int radius){android.graphics.drawable.GradientDrawable d=new android.graphics.drawable.GradientDrawable();d.setColor(color);d.setCornerRadius(dp(radius));d.setStroke(dp(1),stroke);return d;}
    private void card(View v){LinearLayout box=new LinearLayout(this);box.setOrientation(LinearLayout.VERTICAL);box.setPadding(dp(18),dp(17),dp(18),dp(17));box.setBackground(makeShape(PANEL,0xFFDCE6F2,19));box.setElevation(dp(4));LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-1,-2);p.bottomMargin=dp(15);content.addView(box,p);box.addView(v);}
    private Button button(String label,Runnable action){Button b=new Button(this);b.setText(label);b.setTextColor(Color.WHITE);b.setAllCaps(false);b.setTypeface(null,Typeface.BOLD);b.setTextSize(13);android.graphics.drawable.GradientDrawable bg=new android.graphics.drawable.GradientDrawable(android.graphics.drawable.GradientDrawable.Orientation.LEFT_RIGHT,new int[]{0xFF2563EB,0xFF1D4ED8});bg.setCornerRadius(dp(13));bg.setStroke(dp(1),0xFF1D4ED8);b.setBackground(bg);b.setPadding(dp(14),dp(12),dp(14),dp(12));b.setMinHeight(dp(50));b.setElevation(dp(4));b.setLetterSpacing(.025f);b.setOnClickListener(v->{v.animate().scaleX(.98f).scaleY(.98f).setDuration(80).withEndAction(()->v.animate().scaleX(1f).scaleY(1f).setDuration(100).start()).start();action.run();});return b;}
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
        TextView hero=text("Belanja digital\\njadi lebih mudah.",27,INK,true);hero.setLineSpacing(dp(3),1f);card(hero);card(text("⚡  PRODUK DIGITAL  •  CEPAT  •  PRAKTIS",11,RED,true));
        identityInput=field("Username atau email",false);card(identityInput);
        passwordInput=field("Password",true);card(passwordInput);
        content.addView(button("LOGIN",()->{
            String id=identityInput.getText().toString().trim(),pw=passwordInput.getText().toString();
            if(id.isEmpty()||pw.isEmpty()){showMsg("Username/email dan password wajib diisi.");return;}
            JSONObject body=new JSONObject();try{body.put("identity",id);body.put("password",pw);}catch(Exception ignored){}
            work("Memeriksa akun...",new Task(){public JSONObject run()throws Exception{return request("/api/buyer-login","POST",body,false);}public void done(JSONObject r){saveSession(r.optJSONObject("session"));loadDashboard();}});
        }));
        gap(4);content.addView(button("LUPA SANDI?",()->showForgotPassword()));
        gap(10);content.addView(button("LANJUTKAN DENGAN GOOGLE",()->startGoogleLogin()));
        gap(12);content.addView(button("DAFTAR AKUN BARU",()->showRegister()));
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
        gap(10);content.addView(button("DAFTAR DENGAN GOOGLE",()->startGoogleLogin()));
        gap(10);content.addView(button("KEMBALI KE LOGIN",()->showLogin()));
    }
    private void loadDashboard(){
        work("Memuat akun...",new Task(){public JSONObject run()throws Exception{return request("/api/buyer-dashboard","GET",null,true);}public void done(JSONObject r){dashboard=r;showDashboard();}});
    }
    private String rupiah(double n){return "Rp"+String.format(new java.util.Locale("id","ID"),"%,.0f",n).replace(',','.');}
    private void showDashboard(){
        JSONObject user=dashboard.optJSONObject("user"),store=dashboard.optJSONObject("store");
        String name=user==null?"Buyer":user.optString("display_name",user.optString("username","Buyer"));
        base("DASHBOARD");
        TextView welcome=text("Selamat datang,\\n"+name+" 👋",23,INK,true);welcome.setLineSpacing(dp(3),1f);card(welcome);
        TextView bal=text("SALDO WALLET\n"+rupiah(dashboard.optDouble("balance",0)),21,RED,true);card(bal);
        TextView stats=text("Total pesanan: "+dashboard.optInt("orderCount",0)+"\nStatus toko: "+((store!=null&&store.optBoolean("isOpen"))?"BUKA":"TUTUP"),15,INK,true);card(stats);
        content.addView(button("MULAI BELANJA",()->showStore()));
        gap(8);content.addView(button("RIWAYAT PESANAN",()->loadHistory()));
        gap(8);content.addView(button("PROFIL AKUN",()->showProfile()));
        gap(8);content.addView(button("DEPOSIT WALLET",()->showDeposit()));
        gap(8);content.addView(button("BUKA WEBSITE RAKXZ STORE",()->startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(BASE)))));
        gap(8);content.addView(button("KELUAR",()->{prefs.edit().clear().apply();accessToken="";refreshToken="";showLogin();}));
    }
    private void showStore(){
        base("TOKO");gap(8);card(text("Pilih produk digital",23,INK,true));
        product("SYAM","Member 1 Hari — Rp3.000","Member 7 Hari — Rp15.000","Member 30 Hari — Rp25.000","FULL UP (PERMANENT) — Rp40.000");
        product("NOKOS","Nokos Whatsapp Indonesia — Rp5.000");
    }
    private void product(String type,String... choices){
        LinearLayout box=new LinearLayout(this);box.setOrientation(LinearLayout.VERTICAL);box.setPadding(dp(14),dp(12),dp(14),dp(12));box.setBackground(makeShape(PANEL,LINE,17));box.setElevation(dp(3));LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-1,-2);p.bottomMargin=dp(13);content.addView(box,p);
        TextView title=text((type.equals("SYAM")?"✦  ":"▣  ")+type,18,INK,true);title.setPadding(0,0,0,dp(8));box.addView(title);
        for(String choice:choices){Button b=new Button(this);b.setText(choice);b.setAllCaps(false);b.setTextColor(INK);b.setOnClickListener(v->checkout(type,choice));box.addView(b);}
    }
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
        base("RIWAYAT");if(orders==null||orders.length()==0){card(text("Belum ada pesanan.",15,MUTED,false));return;}
        for(int i=0;i<orders.length();i++){JSONObject o=orders.optJSONObject(i);if(o==null)continue;String s=o.optString("product")+"\n"+o.optString("license")+"\n"+rupiah(o.optDouble("price"))+"\nStatus: "+o.optString("status")+"\nID: "+o.optString("order_id");card(text(s,14,INK,false));}
        content.addView(button("KEMBALI",()->loadDashboard()));
    }
    private void showProfile(){
        work("Memuat profil...",new Task(){public JSONObject run()throws Exception{return request("/api/buyer-profile","GET",null,true);}public void done(JSONObject r){JSONObject p=r.optJSONObject("profile");base("PROFIL");if(p!=null){card(text("Username: "+p.optString("username")+"\nNama: "+p.optString("display_name")+"\nEmail: "+p.optString("email")+"\nNomor HP: "+p.optString("phone_number"),15,INK,false));}content.addView(button("KEMBALI",()->loadDashboard()));}});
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
