package id.rakxz.store;

import android.app.Activity;
import android.os.Bundle;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.GridLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;
import android.content.Intent;
import android.net.Uri;
import org.json.JSONObject;
import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import android.util.Base64;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * RAKXZ STORE native Android buyer app.
 * This Activity deliberately uses Android Views only: no WebView.
 */
public class MainActivity extends Activity {
    private static final int NAVY = Color.rgb(9, 22, 48);
    private static final int BLUE = Color.rgb(37, 99, 235);
    private static final int CYAN = Color.rgb(34, 211, 238);
    private static final int BG = Color.rgb(234, 242, 255);
    private static final int INK = Color.rgb(15, 23, 42);
    private static final int MUTED = Color.rgb(100, 116, 139);
    private LinearLayout root, content, bottom;
    private GridLayout dashboardMenuGrid;
    private String currentPage = "Dashboard";
    private boolean dark = false;
    private static final String API_BASE = "https://rakxzstore.web.id/api/";
    private static final String PREFS = "rakxz_buyer_session";
    private final ExecutorService network = Executors.newSingleThreadExecutor();
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private String accessToken = "";
    private String refreshToken = "";
    private String buyerName = "";
    private String buyerEmail = "";
    private double walletBalance = 0;
    private TextView dashboardName, dashboardBalance;
    private String selectedProduct = "SYAM";
    private String selectedLicense = "Member 1 Hari";
    private int selectedPrice = 3000;
    private EditText checkoutUsername, checkoutPassword;
    private EditText waChannelField, waQuantityField;
    private String activeChatId = "";
    private LinearLayout chatMessagesContainer;
    private EditText chatInput;
    private TextView chatStatus;
    private final Runnable chatPoll = new Runnable() { @Override public void run() { if ("Live Chat".equals(currentPage)) { loadChatMessages(); mainHandler.postDelayed(this,3000); } } };

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(BG);
        getWindow().setNavigationBarColor(Color.WHITE);
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        SharedPreferences prefs = getSharedPreferences(PREFS, MODE_PRIVATE);
        accessToken = prefs.getString("access_token", "");
        refreshToken = prefs.getString("refresh_token", "");
        showPage(accessToken.isEmpty() ? "Login" : "Dashboard");
    }

    private int surface() { return dark ? Color.rgb(17, 29, 51) : Color.WHITE; }
    private int background() { return dark ? Color.rgb(7, 16, 33) : BG; }
    private int foreground() { return dark ? Color.WHITE : INK; }

    private GradientDrawable shape(int color, int radius, int stroke) {
        GradientDrawable d = new GradientDrawable();
        d.setColor(color); d.setCornerRadius(dp(radius));
        if (stroke != 0) d.setStroke(dp(1), stroke);
        return d;
    }
    private int dp(float n) { return (int)(n * getResources().getDisplayMetrics().density + .5f); }

    private TextView text(String value, int size, int color, boolean bold) {
        TextView v = new TextView(this);
        v.setText(value); v.setTextSize(size); v.setTextColor(color);
        v.setTypeface(Typeface.DEFAULT, bold ? Typeface.BOLD : Typeface.NORMAL);
        return v;
    }
    private LinearLayout column() {
        LinearLayout l = new LinearLayout(this); l.setOrientation(LinearLayout.VERTICAL); return l;
    }
    private LinearLayout row() {
        LinearLayout l = new LinearLayout(this); l.setOrientation(LinearLayout.HORIZONTAL);
        l.setGravity(Gravity.CENTER_VERTICAL); return l;
    }
    private void pad(View v, int h, int vertical) { v.setPadding(dp(h), dp(vertical), dp(h), dp(vertical)); }
    private void gap(LinearLayout parent, int height) {
        View v = new View(this); parent.addView(v, new LinearLayout.LayoutParams(1, dp(height)));
    }
    private Button button(String label, boolean primary, Runnable action) {
        Button b = new Button(this); b.setText(label); b.setAllCaps(false);
        b.setTextSize(14); b.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        b.setTextColor(primary ? Color.WHITE : BLUE);
        b.setBackground(shape(primary ? BLUE : surface(), 13, primary ? BLUE : Color.rgb(191,219,254)));
        b.setPadding(dp(16), dp(8), dp(16), dp(8));
        b.setOnClickListener(v -> action.run());
        return b;
    }
    private LinearLayout card() {
        LinearLayout c = column(); pad(c, 16, 15);
        c.setBackground(shape(surface(), 18, dark ? Color.rgb(42,61,91) : Color.rgb(220,232,250)));
        return c;
    }
    private void addLabel(LinearLayout parent, String label) {
        TextView t = text(label, 13, MUTED, true);
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, -2);
        p.bottomMargin = dp(7); parent.addView(t,p);
    }
    private EditText field(String hint, int inputType) {
        EditText e = new EditText(this); e.setSingleLine(true); e.setTextSize(14);
        e.setHint(hint); e.setInputType(inputType); e.setPadding(dp(13),0,dp(13),0);
        e.setBackground(shape(dark ? Color.rgb(8,19,39) : Color.rgb(248,250,255), 12,
            dark ? Color.rgb(55,75,105) : Color.rgb(203,218,240)));
        e.setTextColor(foreground()); e.setHintTextColor(MUTED);
        return e;
    }

    private void showPage(String page) {
        if (!"Login".equals(page) && !"Daftar".equals(page) && accessToken.isEmpty()) page = "Login";
        currentPage = page;
        root = column(); root.setBackgroundColor(background());
        setContentView(root);

        LinearLayout header = row(); pad(header,14,10);
        header.setBackgroundColor(surface());
        TextView menu = text("☰",22,Color.WHITE,true);
        menu.setGravity(Gravity.CENTER);
        menu.setBackground(shape(NAVY,13,0));
        header.addView(menu,new LinearLayout.LayoutParams(dp(42),dp(42)));
        menu.setOnClickListener(v -> showPage("Menu"));
        LinearLayout brandRow = row();
        brandRow.setPadding(dp(10),0,0,0);
        TextView brand = text("RAKXZ ",16,foreground(),true);
        TextView store = text("STORE",16,BLUE,true);
        brandRow.addView(brand); brandRow.addView(store);
        header.addView(brandRow,new LinearLayout.LayoutParams(0,-2,1));
        TextView balanceChip=text("Saldo: "+rupiah(walletBalance),10,Color.WHITE,true);
        balanceChip.setGravity(Gravity.CENTER);
        balanceChip.setPadding(dp(10),dp(11),dp(10),dp(11));
        balanceChip.setBackground(shape(NAVY,11,BLUE));
        header.addView(balanceChip);
        balanceChip.setOnClickListener(v->showPage("Deposit"));
        TextView profileIcon=text("●",17,BLUE,true);
        profileIcon.setGravity(Gravity.CENTER);
        profileIcon.setBackground(shape(Color.rgb(239,246,255),12,Color.rgb(191,219,254)));
        LinearLayout.LayoutParams profileParams=new LinearLayout.LayoutParams(dp(40),dp(40));
        profileParams.leftMargin=dp(7);
        header.addView(profileIcon,profileParams);
        profileIcon.setOnClickListener(v->showPage("Profil"));
        root.addView(header);

        ScrollView scroll = new ScrollView(this);
        content = column(); pad(content,18,18); scroll.addView(content);
        root.addView(scroll,new LinearLayout.LayoutParams(-1,0,1));
        render(page);
        if (!"Login".equals(page) && !"Daftar".equals(page)) buildBottom();
        if ("Dashboard".equals(page)) loadDashboard();
    }

    private void title(String heading, String subtitle) {
        TextView h = text(heading,24,foreground(),true); content.addView(h);
        TextView s = text(subtitle,13,MUTED,false);
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1,-2); p.topMargin=dp(5); p.bottomMargin=dp(18);
        content.addView(s,p);
    }
    private void section(String heading) {
        TextView t = text(heading,17,foreground(),true);
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1,-2); p.topMargin=dp(14); p.bottomMargin=dp(10);
        content.addView(t,p);
    }
    private void tile(String icon, String name, String detail, Runnable click) {
        LinearLayout c = card(); LinearLayout r=row();
        TextView i=text(icon,23,BLUE,true); i.setGravity(Gravity.CENTER);
        i.setBackground(shape(dark?Color.rgb(22,48,91):Color.rgb(232,241,255),14,0));
        r.addView(i,new LinearLayout.LayoutParams(dp(48),dp(48)));
        LinearLayout words=column(); words.setPadding(dp(12),0,0,0);
        words.addView(text(name,15,foreground(),true));
        TextView d=text(detail,12,MUTED,false);
        LinearLayout.LayoutParams dp=new LinearLayout.LayoutParams(-1,-2); dp.topMargin=dp(3); words.addView(d,dp);
        r.addView(words,new LinearLayout.LayoutParams(0,-2,1));
        r.addView(text("›",26,BLUE,true));
        c.addView(r); c.setOnClickListener(v->click.run());
        LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-1,-2); p.bottomMargin=dp(10);
        content.addView(c,p);
    }
    private void dashboardLink(String symbol,String name,String detail,Runnable click) {
        LinearLayout item=column();pad(item,7,8);
        item.setBackground(shape(Color.WHITE,12,Color.rgb(203,213,225)));
        LinearLayout iconBox=row();iconBox.setGravity(Gravity.CENTER);
        TextView ico=text(symbol,18,BLUE,true);ico.setGravity(Gravity.CENTER);
        ico.setBackground(shape(Color.rgb(239,246,255),9,0));
        iconBox.addView(ico,new LinearLayout.LayoutParams(dp(29),dp(29)));
        item.addView(iconBox);
        TextView title=text(name,9,INK,true);title.setMaxLines(2);
        LinearLayout.LayoutParams tp=new LinearLayout.LayoutParams(-1,-2);tp.topMargin=dp(6);item.addView(title,tp);
        TextView desc=text(detail,7,MUTED,false);desc.setMaxLines(2);
        LinearLayout.LayoutParams dpv=new LinearLayout.LayoutParams(-1,-2);dpv.topMargin=dp(3);item.addView(desc,dpv);
        item.setOnClickListener(v->click.run());
        GridLayout.LayoutParams p=new GridLayout.LayoutParams();
        p.width=0;p.height=-2;p.columnSpec=GridLayout.spec(GridLayout.UNDEFINED,1f);
        p.setMargins(dp(3),dp(3),dp(3),dp(5));
        dashboardMenuGrid.addView(item,p);
    }

    private void actionCard(String name, String desc, String action, Runnable click) {
        LinearLayout c=card(); c.addView(text(name,16,foreground(),true));
        TextView d=text(desc,13,MUTED,false); LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-1,-2);p.topMargin=dp(6);p.bottomMargin=dp(12);c.addView(d,p);
        c.addView(button(action,true,click));
        LinearLayout.LayoutParams cp=new LinearLayout.LayoutParams(-1,-2);cp.bottomMargin=dp(12);content.addView(c,cp);
    }

    private void render(String page) {
        switch(page) {
            case "Dashboard":
                LinearLayout welcomeCard=card(); pad(welcomeCard,20,18);
                TextView eyebrow=text("DASHBOARD",11,BLUE,true);
                eyebrow.setLetterSpacing(.18f);
                welcomeCard.addView(eyebrow);
                dashboardName=text("Halo, "+(buyerName.isEmpty()?"Buyer":buyerName)+"!",27,INK,true);
                LinearLayout.LayoutParams wp=new LinearLayout.LayoutParams(-1,-2);wp.topMargin=dp(8);welcomeCard.addView(dashboardName,wp);
                TextView emailLine=text(buyerEmail.isEmpty()?"Selamat datang di RAKXZ STORE":buyerEmail,13,MUTED,false);
                LinearLayout.LayoutParams ep=new LinearLayout.LayoutParams(-1,-2);ep.topMargin=dp(5);welcomeCard.addView(emailLine,ep);
                LinearLayout.LayoutParams welcomeParams=new LinearLayout.LayoutParams(-1,-2);welcomeParams.bottomMargin=dp(14);content.addView(welcomeCard,welcomeParams);
                LinearLayout balanceCard=column();pad(balanceCard,22,22);
                GradientDrawable balanceBg=new GradientDrawable(GradientDrawable.Orientation.TL_BR,new int[]{Color.rgb(125,211,252),Color.rgb(37,99,235),Color.rgb(16,43,99),Color.rgb(5,11,25)});
                balanceBg.setCornerRadius(dp(22));balanceCard.setBackground(balanceBg);
                balanceCard.addView(text("SALDO KAMU",12,Color.rgb(219,234,254),true));
                dashboardBalance=text(rupiah(walletBalance),32,Color.WHITE,true);
                LinearLayout.LayoutParams bp=new LinearLayout.LayoutParams(-1,-2);bp.topMargin=dp(8);bp.bottomMargin=dp(16);balanceCard.addView(dashboardBalance,bp);
                Button depositButton=button("+ Deposit Saldo",true,()->showPage("Deposit"));
                depositButton.setTextColor(NAVY);
                depositButton.setBackground(shape(CYAN,11,Color.rgb(125,211,252)));
                balanceCard.addView(depositButton);
                LinearLayout.LayoutParams bcp=new LinearLayout.LayoutParams(-1,-2);bcp.bottomMargin=dp(15);content.addView(balanceCard,bcp);
                LinearLayout stats=row();
                LinearLayout orderStat=card();orderStat.addView(text("TOTAL PESANAN",10,MUTED,true));orderStat.addView(text("Lihat riwayat  ›",16,INK,true));
                orderStat.setOnClickListener(v->showPage("Riwayat"));
                LinearLayout storeStat=card();storeStat.addView(text("STATUS TOKO",10,MUTED,true));storeStat.addView(text("Memeriksa...",16,INK,true));
                LinearLayout.LayoutParams stp=new LinearLayout.LayoutParams(0,-2,1);stp.rightMargin=dp(6);stats.addView(orderStat,stp);
                LinearLayout.LayoutParams stp2=new LinearLayout.LayoutParams(0,-2,1);stp2.leftMargin=dp(6);stats.addView(storeStat,stp2);
                content.addView(stats);
                section("Menu");
                dashboardMenuGrid=new GridLayout(this);dashboardMenuGrid.setColumnCount(4);dashboardMenuGrid.setUseDefaultMargins(false);
                content.addView(dashboardMenuGrid,new LinearLayout.LayoutParams(-1,-2));
                dashboardLink("▣","Belanja Produk","Pilih produk SYAM dan NOKOS",()->showPage("Katalog"));
                dashboardLink("☾","TOOLS ISLAMIC","Baca Al-Qur'an dan lihat waktu shalat",()->showPage("TOOLS ISLAMIC"));
                dashboardLink("◎","Profil Akun","Kelola informasi akunmu",()->showPage("Profil"));
                dashboardLink("▤","Riwayat Order","Lihat status dan detail pesanan",()->showPage("Riwayat"));
                dashboardLink("▰","Deposit Saldo","Isi saldo akunmu",()->showPage("Deposit"));
                dashboardLink("▤","Riwayat Deposit","Lihat transaksi deposit",()->showPage("Riwayat Deposit"));
                dashboardLink("◉","Live Chat","Hubungi admin RAKXZ STORE",()->showPage("Live Chat"));
                TextView footer=text("© 2026 RAKXZ STORE",11,MUTED,false);footer.setGravity(Gravity.CENTER);
                LinearLayout.LayoutParams fp=new LinearLayout.LayoutParams(-1,-2);fp.topMargin=dp(18);content.addView(footer,fp);
                break;
            case "Login": authScreen(false); break;
            case "Daftar": authScreen(true); break;
            case "Katalog":
                title("Katalog Produk","Pilih kategori produk RAKXZ STORE");
                tile("S","SYAM","Paket member dan akses",()->showPage("SYAM"));
                tile("N","NOKOS WhatsApp","Nomor WhatsApp",()->showPage("NOKOS"));
                tile("W","Layanan WhatsApp","Layanan digital WhatsApp",()->showPage("Layanan WhatsApp"));
                break;
            case "SYAM":
                title("Produk SYAM","Pilih paket yang tersedia");
                tile("1","Member 1 Hari","Rp3.000",()->openCheckout("SYAM","Member 1 Hari",3000));
                tile("7","Member 7 Hari","Rp15.000",()->openCheckout("SYAM","Member 7 Hari",15000));
                tile("30","Member 30 Hari","Rp25.000",()->openCheckout("SYAM","Member 30 Hari",25000));
                tile("∞","FULL UP (PERMANENT)","Rp40.000",()->openCheckout("SYAM","FULL UP (PERMANENT)",40000));
                tile("C","Member Custom 1-30 Hari","Rp3.000 per hari",()->openCheckout("SYAM","Member Custom 1 Hari",3000));
                break;
            case "NOKOS":
                title("NOKOS WhatsApp","Nomor Indonesia");
                actionCard("Nokos WhatsApp Indonesia","Rp5.000 · Stok tersedia diperiksa langsung dari server.","Lanjutkan",()->checkNokosAndCheckout());
                break;
            case "Layanan WhatsApp":
                renderWhatsappService();
                break;
            case "Checkout SYAM": case "Checkout NOKOS": case "Checkout WhatsApp":
                renderCheckout(page);
                break;
            case "Deposit":
                title("Deposit Saldo","Tambah saldo melalui QRIS Dipayuk");
                LinearLayout depositBalanceCard=card();
                depositBalanceCard.addView(text("SALDO WALLET",12,MUTED,true));
                TextView balanceValue=text(rupiah(walletBalance),25,BLUE,true);
                depositBalanceCard.addView(balanceValue);
                content.addView(depositBalanceCard);
                gap(content,14); addLabel(content,"Nominal deposit");
                EditText depositAmount=field("Minimal Rp1.000",2);
                content.addView(depositAmount,new LinearLayout.LayoutParams(-1,dp(52)));
                gap(content,12);
                TextView depositMessage=text("Pembayaran hanya akan menambah saldo setelah diverifikasi Dipayuk.",13,MUTED,false);
                content.addView(depositMessage);
                gap(content,12);
                content.addView(button("Buat Tagihan QRIS",true,()->createWalletDeposit(depositAmount,depositMessage)));
                gap(content,8);
                content.addView(button("Riwayat Deposit",false,()->showPage("Riwayat Deposit")));
                break;
            case "Riwayat":
                title("Riwayat Pesanan","Transaksi dari akun website dan aplikasi");
                loadOrderHistory();
                break;
            case "Riwayat Deposit":
                title("Riwayat Deposit","Riwayat isi saldo wallet");
                loadDepositHistory();
                break;
            case "Profil":
                renderProfile();
                break;
            case "TOOLS ISLAMIC":
                title("TOOLS ISLAMIC","Fitur Islami dalam aplikasi");
                tile("Q","Al-Qur'an","114 surah dan terjemahan",()->showPage("Al-Qur'an"));
                tile("◷","Jadwal Salat","Waktu salat berdasarkan kota",()->showPage("Jadwal Salat"));
                break;
            case "Al-Qur'an":
                title("Al-Qur'an","114 surah · Arab dan terjemahan Indonesia");
                content.addView(text("Konten Al-Qur'an akan menggunakan data lokal aplikasi agar dapat dibuka dengan cepat.",13,MUTED,false));
                break;
            case "Jadwal Salat":
                title("Jadwal Salat","Atur lokasi untuk melihat waktu salat");
                content.addView(field("Cari kota",1),new LinearLayout.LayoutParams(-1,dp(52)));
                gap(content,12);content.addView(text("Jadwal salat dan imsak akan dihubungkan ke layanan jadwal salat.",13,MUTED,false));
                break;
            case "Live Chat":
                renderLiveChat();
                break;
            case "Menu":
                title("Menu","Navigasi aplikasi");
                String[] pages={"Dashboard","Katalog","Deposit","Riwayat","Riwayat Deposit","TOOLS ISLAMIC","Live Chat","Profil","Pengaturan"};
                for(String p:pages) tile("›",p,"Buka "+p,()->showPage(p));
                tile("↪","Login / Ganti Akun","Keluar dari sesi buyer",()->{clearSession();showPage("Login");});
                break;
            case "Pengaturan":
                title("Pengaturan","Preferensi aplikasi");
                tile("◐","Tema","Ganti tema terang atau gelap",()->{dark=!dark;showPage("Pengaturan");});
                tile("i","Tentang aplikasi","RAKXZ STORE Android Native",()->notice("RAKXZ STORE · Aplikasi Android native."));
                break;
            default:
                title(page,"RAKXZ STORE");
                content.addView(text("Halaman ini sedang disiapkan.",14,MUTED,false));
                break;
        }
    }

    private void authScreen(boolean register) {
        title(register ? "Buat Akun" : "Masuk ke Akun", "Gunakan akun RAKXZ STORE yang sama dengan website");
        LinearLayout c = card();
        addLabel(c, register ? "Username" : "Email atau username");
        EditText identity = field(register ? "Username (3-24 karakter)" : "Masukkan email atau username", 1);
        c.addView(identity, new LinearLayout.LayoutParams(-1, dp(52)));
        EditText phone = null, email = null, confirmation = null;
        if (register) {
            gap(c, 10); addLabel(c, "Nomor handphone");
            phone = field("Masukkan nomor handphone", 3);
            c.addView(phone, new LinearLayout.LayoutParams(-1, dp(52)));
            gap(c, 10); addLabel(c, "Email");
            email = field("Masukkan email aktif", 33);
            c.addView(email, new LinearLayout.LayoutParams(-1, dp(52)));
        }
        gap(c, 10); addLabel(c, "Password");
        EditText password = field("Masukkan password", 129);
        c.addView(password, new LinearLayout.LayoutParams(-1, dp(52)));
        if (register) {
            gap(c, 10); addLabel(c, "Konfirmasi password");
            confirmation = field("Ulangi password", 129);
            c.addView(confirmation, new LinearLayout.LayoutParams(-1, dp(52)));
        }
        final EditText phoneField = phone, emailField = email, confirmField = confirmation;
        gap(c, 16);
        final Button[] submitRef = new Button[1];
        submitRef[0] = button(register ? "Daftar Akun" : "Login", true, () -> {
            String id = identity.getText().toString().trim();
            String pass = password.getText().toString();
            if (id.isEmpty() || pass.isEmpty()) { notice("Username/email dan password wajib diisi."); return; }
            if (register) {
                String ph = phoneField.getText().toString().trim();
                String em = emailField.getText().toString().trim().toLowerCase();
                if (!id.matches("[a-zA-Z0-9_]{3,24}")) { notice("Username harus 3-24 karakter dan hanya memakai huruf, angka, atau underscore."); return; }
                if (!ph.matches("[0-9+ \\-]{8,20}")) { notice("Nomor handphone tidak valid."); return; }
                if (!em.matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}")) { notice("Format email tidak valid."); return; }
                if (pass.length() < 8 || pass.length() > 128) { notice("Password harus 8-128 karakter."); return; }
                if (!pass.equals(confirmField.getText().toString())) { notice("Konfirmasi password tidak cocok."); return; }
                JSONObject body = new JSONObject();
                try { body.put("username", id.toLowerCase()); body.put("phone", ph); body.put("email", em); body.put("password", pass); }
                catch (Exception ignored) {}
                submitRef[0].setEnabled(false);
                network.execute(() -> {
                    try {
                        JSONObject result = apiRequest("buyer-register", "POST", body, null);
                        JSONObject session = result.optJSONObject("session");
                        if (session != null && session.has("access_token")) {
                            saveSession(session);
                            mainHandler.post(() -> { submitRef[0].setEnabled(true); notice("Pendaftaran berhasil."); showPage("Dashboard"); });
                        } else {
                            mainHandler.post(() -> { submitRef[0].setEnabled(true); notice("Akun dibuat. Jika konfirmasi email aktif, verifikasi email terlebih dahulu lalu login."); showPage("Login"); });
                        }
                    } catch (Exception e) {
                        mainHandler.post(() -> { submitRef[0].setEnabled(true); notice(e.getMessage()); });
                    }
                });
            } else {
                JSONObject body = new JSONObject();
                try { body.put("identity", id); body.put("password", pass); } catch (Exception ignored) {}
                submitRef[0].setEnabled(false);
                network.execute(() -> {
                    try {
                        JSONObject result = apiRequest("buyer-login", "POST", body, null);
                        JSONObject session = result.optJSONObject("session");
                        if (session == null || !session.has("access_token") || !session.has("refresh_token"))
                            throw new Exception("Data sesi login tidak lengkap.");
                        saveSession(session);
                        mainHandler.post(() -> { submitRef[0].setEnabled(true); showPage("Dashboard"); });
                    } catch (Exception e) {
                        mainHandler.post(() -> { submitRef[0].setEnabled(true); notice(e.getMessage()); });
                    }
                });
            }
        });
        c.addView(submitRef[0]);
        gap(c, 8);
        if (!register) {
            c.addView(button("Masuk dengan Google",false,()->startGoogleLogin()));
            gap(c,8);
        }
        c.addView(button(register ? "Sudah punya akun? Login" : "Belum punya akun? Daftar", false,
            () -> showPage(register ? "Login" : "Daftar")));
        if (!register) {
            gap(c, 8);
            c.addView(button("Kembali ke Dashboard", false, () -> {
                if (!accessToken.isEmpty()) showPage("Dashboard");
                else notice("Silakan login terlebih dahulu.");
            }));
        }
        content.addView(c);
    }

    private JSONObject apiRequest(String path, String method, JSONObject body, String token) throws Exception {
        HttpURLConnection connection = (HttpURLConnection) new URL(API_BASE + path).openConnection();
        connection.setRequestMethod(method);
        connection.setConnectTimeout(15000);
        connection.setReadTimeout(20000);
        connection.setRequestProperty("Accept", "application/json");
        connection.setRequestProperty("Cache-Control", "no-store");
        if (body != null) {
            connection.setDoOutput(true);
            connection.setRequestProperty("Content-Type", "application/json; charset=UTF-8");
            byte[] bytes = body.toString().getBytes(StandardCharsets.UTF_8);
            try (OutputStream out = connection.getOutputStream()) { out.write(bytes); }
        }
        if (token != null && !token.isEmpty()) connection.setRequestProperty("Authorization", "Bearer " + token);
        int status = connection.getResponseCode();
        InputStream stream = status >= 400 ? connection.getErrorStream() : connection.getInputStream();
        StringBuilder response = new StringBuilder();
        if (stream != null) {
            try (BufferedReader reader = new BufferedReader(new InputStreamReader(stream, StandardCharsets.UTF_8))) {
                String line; while ((line = reader.readLine()) != null) response.append(line);
            }
        }
        connection.disconnect();
        JSONObject json = response.length() > 0 ? new JSONObject(response.toString()) : new JSONObject();
        if (status == 401 && token != null && !token.isEmpty() && !refreshToken.isEmpty()) {
            try {
                refreshAccessToken();
                return apiRequest(path, method, body, accessToken);
            } catch (Exception refreshError) {
                clearSession();
                throw new Exception("Sesi login telah berakhir. Silakan login kembali.");
            }
        }
        if (status < 200 || status >= 300) throw new Exception(json.optString("error", "Permintaan gagal (" + status + ")."));
        return json;
    }

    private void refreshAccessToken() throws Exception {
        HttpURLConnection connection=(HttpURLConnection)new URL("https://ngkfuwkycldpylgdpdis.supabase.co/auth/v1/token?grant_type=refresh_token").openConnection();
        connection.setRequestMethod("POST"); connection.setConnectTimeout(15000); connection.setReadTimeout(20000);
        connection.setRequestProperty("Content-Type","application/json");
        connection.setRequestProperty("apikey","sb_publishable_Rt1sYChTip0MlAQfV2dWzQ_LbeeCMSH");
        connection.setDoOutput(true);
        JSONObject body=new JSONObject(); body.put("refresh_token",refreshToken);
        try(OutputStream out=connection.getOutputStream()){out.write(body.toString().getBytes(StandardCharsets.UTF_8));}
        int status=connection.getResponseCode();
        InputStream stream=status>=400?connection.getErrorStream():connection.getInputStream();
        StringBuilder response=new StringBuilder();
        if(stream!=null)try(BufferedReader reader=new BufferedReader(new InputStreamReader(stream,StandardCharsets.UTF_8))){String line;while((line=reader.readLine())!=null)response.append(line);}
        connection.disconnect();
        JSONObject result=new JSONObject(response.toString());
        if(status<200||status>=300||!result.has("access_token")||!result.has("refresh_token"))
            throw new Exception("Sesi tidak dapat diperbarui.");
        saveSession(result);
    }

    private void saveSession(JSONObject session) {
        accessToken = session.optString("access_token", "");
        refreshToken = session.optString("refresh_token", "");
        getSharedPreferences(PREFS, MODE_PRIVATE).edit()
            .putString("access_token", accessToken)
            .putString("refresh_token", refreshToken).apply();
    }

    private void clearSession() {
        accessToken = ""; refreshToken = "";
        getSharedPreferences(PREFS, MODE_PRIVATE).edit().clear().apply();
    }

    private void loadDashboard() {
        if (accessToken.isEmpty()) return;
        network.execute(() -> {
            try {
                JSONObject result = apiRequest("buyer-dashboard", "GET", null, accessToken);
                JSONObject user = result.optJSONObject("user");
                buyerName = user == null ? "" : user.optString("display_name", user.optString("username", ""));
                buyerEmail = user == null ? "" : user.optString("email", "");
                walletBalance = result.optDouble("balance", 0);
                mainHandler.post(() -> {
                    if (dashboardName != null) dashboardName.setText("Halo, "+(buyerName.isEmpty() ? "Buyer" : buyerName)+"!");
                    if (dashboardBalance != null) dashboardBalance.setText(rupiah(walletBalance));
                });
            } catch (Exception e) {
                mainHandler.post(() -> {
                    if (e.getMessage() != null && (e.getMessage().contains("Sesi login") || e.getMessage().contains("Silakan login"))) {
                        clearSession(); showPage("Login");
                    } else notice("Gagal memuat dashboard: " + e.getMessage());
                });
            }
        });
    }

    private String rupiah(double amount) {
        return "Rp" + String.format(java.util.Locale.forLanguageTag("id-ID"), "%,.0f", amount).replace(',', '.');
    }

    private void openCheckout(String product, String license, int price) {
        selectedProduct = product; selectedLicense = license; selectedPrice = price;
        showPage(product.equals("SYAM") ? "Checkout SYAM" : "Checkout NOKOS");
    }

    private void checkNokosAndCheckout() {
        network.execute(() -> {
            try {
                JSONObject stock = apiRequest("get-nokos-stock", "GET", null, null);
                int count = stock.optInt("stock", 0);
                mainHandler.post(() -> {
                    if (count <= 0) notice("Stok NOKOS habis, tunggu admin mengisi stok kembali");
                    else openCheckout("NOKOS", "Nokos Whatsapp Indonesia", 5000);
                });
            } catch (Exception e) {
                mainHandler.post(() -> notice("Gagal memeriksa stok NOKOS: " + e.getMessage()));
            }
        });
    }

    private void renderCheckout(String page) {
        String product = page.equals("Checkout NOKOS") ? "NOKOS" : selectedProduct;
        title("Checkout " + product, "Periksa pesanan sebelum menggunakan saldo wallet");
        LinearLayout summary = card();
        summary.addView(text(selectedLicense,17,foreground(),true));
        gap(summary,5);
        summary.addView(text("Harga: " + rupiah(selectedPrice),15,BLUE,true));
        gap(summary,5);
        summary.addView(text("Metode pembayaran: Saldo wallet",13,MUTED,false));
        content.addView(summary);
        if (product.equals("SYAM")) {
            gap(content,12); addLabel(content,"Username SYAM");
            checkoutUsername = field("Username tanpa spasi",1);
            content.addView(checkoutUsername,new LinearLayout.LayoutParams(-1,dp(52)));
            gap(content,10); addLabel(content,"Password SYAM");
            checkoutPassword = field("Minimal 4 karakter, tanpa spasi",129);
            content.addView(checkoutPassword,new LinearLayout.LayoutParams(-1,dp(52)));
        }
        gap(content,16);
        content.addView(button("Beli dengan saldo wallet",true,()->submitWalletOrder(product)));
        gap(content,8);
        content.addView(button("Kembali",false,()->showPage(product.equals("NOKOS")?"NOKOS":"SYAM")));
    }

    private void submitWalletOrder(String product) {
        if (accessToken.isEmpty()) { notice("Silakan login terlebih dahulu."); showPage("Login"); return; }
        String username = product.equals("SYAM") && checkoutUsername != null ? checkoutUsername.getText().toString().trim() : "";
        String password = product.equals("SYAM") && checkoutPassword != null ? checkoutPassword.getText().toString() : "";
        if (product.equals("SYAM")) {
            if (username.isEmpty() || username.length()>80 || username.matches(".*\\\\s+.*")) { notice("Username SYAM wajib diisi dan tidak boleh mengandung spasi."); return; }
            if (!password.matches("\\\\S{4,120}")) { notice("Password SYAM minimal 4 karakter dan tidak boleh mengandung spasi."); return; }
        }
        String orderId = "RKZ-" + java.util.UUID.randomUUID().toString().replace("-","").substring(0,10).toUpperCase(java.util.Locale.ROOT);
        JSONObject body = new JSONObject();
        try {
            body.put("orderId",orderId); body.put("product",product);
            body.put("license",selectedLicense);
            body.put("username",product.equals("SYAM")?username:JSONObject.NULL);
            body.put("password",product.equals("SYAM")?password:JSONObject.NULL);
        } catch(Exception ignored) {}
        network.execute(() -> {
            try {
                JSONObject result = apiRequest("create-syam-invoice","POST",body,accessToken);
                mainHandler.post(() -> {
                    walletBalance = result.optDouble("balance",walletBalance);
                    notice("Pembelian berhasil!\\nID Order: "+result.optString("orderId",orderId)+"\\nStatus: "+result.optString("status","Diproses")+"\\nSaldo wallet: "+rupiah(walletBalance));
                    showPage("Dashboard");
                });
            } catch(Exception e) {
                mainHandler.post(() -> notice(e.getMessage()));
            }
        });
    }

    private void createWalletDeposit(EditText amountField, TextView message) {
        int amount;
        try { amount = Integer.parseInt(amountField.getText().toString().trim()); }
        catch(Exception e) { notice("Masukkan nominal deposit yang valid."); return; }
        if(amount<1000 || amount>10000000) { notice("Nominal deposit minimal Rp1.000 dan maksimal Rp10.000.000."); return; }
        JSONObject body=new JSONObject();
        try { body.put("amount",amount); } catch(Exception ignored) {}
        message.setText("Sedang membuat tagihan Dipayuk...");
        network.execute(() -> {
            try {
                JSONObject result=apiRequest("create-wallet-deposit","POST",body,accessToken);
                String depositId=result.optString("depositId","");
                String payUrl=result.optString("payUrl","");
                String qris=result.optString("qrisImage","");
                getSharedPreferences(PREFS,MODE_PRIVATE).edit()
                    .putString("active_deposit_id",depositId).putString("active_deposit_url",payUrl).apply();
                mainHandler.post(() -> {
                    message.setText("Tagihan dibuat. Total: "+rupiah(result.optDouble("total",amount))+"\\nID: "+depositId+"\\nStatus: Menunggu pembayaran.");
                    if(!payUrl.isEmpty()) content.addView(button("Buka Pembayaran Dipayuk",true,()->openExternal(payUrl)));
                    else if(!qris.isEmpty()) content.addView(button("Buka QRIS",true,()->openExternal(qris)));
                    content.addView(button("Periksa Status Pembayaran",false,()->checkWalletDepositStatus(depositId,message)));
                    mainHandler.postDelayed(() -> checkWalletDepositStatus(depositId,message),15000);
                });
            } catch(Exception e) {
                mainHandler.post(() -> message.setText(e.getMessage()));
            }
        });
    }

    private void openExternal(String url) {
        try { startActivity(new android.content.Intent(android.content.Intent.ACTION_VIEW,android.net.Uri.parse(url))); }
        catch(Exception e) { notice("Tidak dapat membuka tautan pembayaran."); }
    }

    private void checkWalletDepositStatus(String depositId, TextView message) {
        if(depositId==null || depositId.isEmpty()) return;
        network.execute(() -> {
            try {
                JSONObject result=apiRequest("wallet-deposit-status?depositId="+java.net.URLEncoder.encode(depositId,"UTF-8"),"GET",null,accessToken);
                String status=result.optString("status","pending");
                mainHandler.post(() -> {
                    if("paid".equalsIgnoreCase(status)) {
                        message.setText("Pembayaran berhasil diverifikasi. Saldo wallet telah ditambahkan.");
                        getSharedPreferences(PREFS,MODE_PRIVATE).edit().remove("active_deposit_id").remove("active_deposit_url").apply();
                        loadDashboard();
                    } else {
                        message.setText("Status pembayaran: "+status+". Pemeriksaan otomatis akan dilakukan kembali.");
                        mainHandler.postDelayed(() -> checkWalletDepositStatus(depositId,message),15000);
                    }
                });
            } catch(Exception e) {
                mainHandler.post(() -> message.setText("Gagal memeriksa status: "+e.getMessage()));
            }
        });
    }

    private void loadOrderHistory() {
        network.execute(() -> {
            try {
                JSONObject result=apiRequest("order-history","GET",null,accessToken);
                org.json.JSONArray orders=result.optJSONArray("orders");
                mainHandler.post(() -> {
                    if(orders==null || orders.length()==0) { content.addView(text("Belum ada pesanan.",14,MUTED,false)); return; }
                    for(int i=0;i<orders.length();i++) {
                        JSONObject order=orders.optJSONObject(i); if(order==null) continue;
                        LinearLayout item=card();
                        item.addView(text(order.optString("product","Produk"),15,foreground(),true));
                        item.addView(text(order.optString("license","-"),13,MUTED,false));
                        item.addView(text("ID: "+order.optString("order_id","-"),12,MUTED,false));
                        item.addView(text("Harga: "+rupiah(order.optDouble("price",0)),13,BLUE,true));
                        item.addView(text("Status: "+order.optString("status","-")+" · "+order.optString("payment_status","-"),12,MUTED,false));
                        String nokos=order.optString("nokos_number","");
                        if(!nokos.isEmpty() && !"null".equals(nokos)) item.addView(text("Nomor NOKOS: "+nokos,13,foreground(),true));
                        String reason=order.optString("rejection_reason","");
                        if(!reason.isEmpty() && !"null".equals(reason)) item.addView(text("Alasan: "+reason,12,Color.RED,false));
                        LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-1,-2);p.bottomMargin=dp(10);content.addView(item,p);
                    }
                });
            } catch(Exception e) { mainHandler.post(() -> content.addView(text("Gagal memuat riwayat: "+e.getMessage(),13,Color.RED,false))); }
        });
    }

    private void loadDepositHistory() {
        network.execute(() -> {
            try {
                JSONObject result=apiRequest("wallet-deposit-history","GET",null,accessToken);
                org.json.JSONArray deposits=result.optJSONArray("deposits");
                mainHandler.post(() -> {
                    if(deposits==null || deposits.length()==0) { content.addView(text("Belum ada riwayat deposit.",14,MUTED,false)); return; }
                    for(int i=0;i<deposits.length();i++) {
                        JSONObject deposit=deposits.optJSONObject(i); if(deposit==null) continue;
                        LinearLayout item=card();
                        item.addView(text("Deposit "+rupiah(deposit.optDouble("amount",0)),15,foreground(),true));
                        item.addView(text("ID: "+deposit.optString("deposit_id","-"),12,MUTED,false));
                        item.addView(text("Total pembayaran: "+rupiah(deposit.optDouble("payment_total",0)),13,BLUE,true));
                        item.addView(text("Status: "+deposit.optString("status","-"),12,MUTED,false));
                        LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-1,-2);p.bottomMargin=dp(10);content.addView(item,p);
                    }
                });
            } catch(Exception e) { mainHandler.post(() -> content.addView(text("Gagal memuat riwayat deposit: "+e.getMessage(),13,Color.RED,false))); }
        });
    }

    private void startGoogleLogin() {
        try {
            byte[] random=new byte[32]; new SecureRandom().nextBytes(random);
            String verifier=Base64.encodeToString(random,Base64.URL_SAFE|Base64.NO_PADDING|Base64.NO_WRAP);
            byte[] digest=MessageDigest.getInstance("SHA-256").digest(verifier.getBytes(StandardCharsets.US_ASCII));
            String challenge=Base64.encodeToString(digest,Base64.URL_SAFE|Base64.NO_PADDING|Base64.NO_WRAP);
            getSharedPreferences(PREFS,MODE_PRIVATE).edit().putString("oauth_pkce_verifier",verifier).apply();
            String redirect=java.net.URLEncoder.encode("rakxzstore://auth-callback","UTF-8");
            String url="https://ngkfuwkycldpylgdpdis.supabase.co/auth/v1/authorize?provider=google&redirect_to="+redirect+"&code_challenge="+challenge+"&code_challenge_method=s256";
            startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(url)));
        } catch(Exception e) { notice("Tidak dapat memulai login Google."); }
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        Uri uri=intent.getData();
        if(uri==null || !"rakxzstore".equals(uri.getScheme()) || !"auth-callback".equals(uri.getHost())) return;
        String code=uri.getQueryParameter("code");
        if(code==null || code.isEmpty()) { notice("Login Google tidak berhasil diselesaikan."); return; }
        String verifier=getSharedPreferences(PREFS,MODE_PRIVATE).getString("oauth_pkce_verifier","");
        if(verifier.isEmpty()) { notice("Sesi verifikasi Google tidak ditemukan. Ulangi login."); return; }
        network.execute(() -> {
            try {
                HttpURLConnection connection=(HttpURLConnection)new URL("https://ngkfuwkycldpylgdpdis.supabase.co/auth/v1/token?grant_type=pkce").openConnection();
                connection.setRequestMethod("POST"); connection.setConnectTimeout(15000); connection.setReadTimeout(20000);
                connection.setRequestProperty("Content-Type","application/json"); connection.setRequestProperty("apikey","sb_publishable_Rt1sYChTip0MlAQfV2dWzQ_LbeeCMSH");
                connection.setDoOutput(true);
                JSONObject body=new JSONObject(); body.put("auth_code",code); body.put("code_verifier",verifier);
                try(OutputStream out=connection.getOutputStream()){out.write(body.toString().getBytes(StandardCharsets.UTF_8));}
                int status=connection.getResponseCode();
                InputStream stream=status>=400?connection.getErrorStream():connection.getInputStream();
                StringBuilder response=new StringBuilder();
                if(stream!=null)try(BufferedReader reader=new BufferedReader(new InputStreamReader(stream,StandardCharsets.UTF_8))){String line;while((line=reader.readLine())!=null)response.append(line);}
                connection.disconnect();
                JSONObject result=new JSONObject(response.toString());
                if(status<200||status>=300||!result.has("access_token")||!result.has("refresh_token"))
                    throw new Exception(result.optString("msg",result.optString("message","Verifikasi Google gagal.")));
                saveSession(result);
                getSharedPreferences(PREFS,MODE_PRIVATE).edit().remove("oauth_pkce_verifier").apply();
                mainHandler.post(()->showPage("Dashboard"));
            } catch(Exception e) { mainHandler.post(()->notice(e.getMessage()==null?"Login Google gagal.":e.getMessage())); }
        });
    }

    private void renderProfile() {
        title("Profil Saya","Data akun buyer yang sama dengan website");
        LinearLayout panel=card();
        addLabel(panel,"Nama tampilan");
        EditText display=field("Nama tampilan",1);
        panel.addView(display,new LinearLayout.LayoutParams(-1,dp(52)));
        gap(panel,10); addLabel(panel,"Nomor handphone");
        EditText phone=field("Nomor handphone",3);
        panel.addView(phone,new LinearLayout.LayoutParams(-1,dp(52)));
        gap(panel,10);
        TextView emailView=text("Memuat email...",12,MUTED,false);
        panel.addView(emailView);
        gap(panel,12);
        panel.addView(button("Simpan Profil",true,()->{
            JSONObject body=new JSONObject();
            try { body.put("display_name",display.getText().toString().trim()); body.put("phone_number",phone.getText().toString().trim()); }
            catch(Exception ignored) {}
            network.execute(()->{
                try {
                    JSONObject result=apiRequest("buyer-profile","POST",body,accessToken);
                    JSONObject profile=result.optJSONObject("profile");
                    buyerName=profile==null?display.getText().toString():profile.optString("display_name","");
                    buyerEmail=profile==null?buyerEmail:profile.optString("email",buyerEmail);
                    mainHandler.post(()->notice("Profil berhasil diperbarui."));
                } catch(Exception e) { mainHandler.post(()->notice(e.getMessage())); }
            });
        }));
        LinearLayout.LayoutParams pp=new LinearLayout.LayoutParams(-1,-2);pp.bottomMargin=dp(12);content.addView(panel,pp);
        actionCard("Saldo wallet",rupiah(walletBalance),"Lihat deposit",()->showPage("Deposit"));
        actionCard("Keluar dari akun","Sesi login akan dihapus dari perangkat ini.","Logout",()->{clearSession();showPage("Login");});
        network.execute(()->{
            try {
                JSONObject result=apiRequest("buyer-profile","GET",null,accessToken);
                JSONObject p=result.optJSONObject("profile");
                if(p!=null) {
                    String n=p.optString("display_name",""), ph=p.optString("phone_number",""), em=p.optString("email","");
                    mainHandler.post(()->{display.setText(n);phone.setText(ph);emailView.setText("Email: "+em);});
                }
            } catch(Exception e) { mainHandler.post(()->emailView.setText("Gagal memuat profil: "+e.getMessage())); }
        });
    }

    private void renderWhatsappService() {
        title("Layanan WhatsApp","Suntik pengikut Saluran WhatsApp");
        LinearLayout panel=card();
        panel.addView(text("Rp75 / pengikut",17,BLUE,true));
        gap(panel,10); addLabel(panel,"Link Saluran WhatsApp");
        waChannelField=field("https://whatsapp.com/channel/...",1);
        panel.addView(waChannelField,new LinearLayout.LayoutParams(-1,dp(52)));
        gap(panel,10); addLabel(panel,"Jumlah pengikut (10-20.000)");
        waQuantityField=field("Masukkan jumlah",2);
        panel.addView(waQuantityField,new LinearLayout.LayoutParams(-1,dp(52)));
        gap(panel,12);
        panel.addView(button("Buat Pesanan",true,()->submitWhatsappService()));
        LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-1,-2);p.bottomMargin=dp(12);content.addView(panel,p);
        content.addView(text("Pesanan menggunakan saldo wallet. Pastikan link yang dimasukkan adalah link undangan Saluran WhatsApp.",12,MUTED,false));
    }

    private void submitWhatsappService() {
        String link=waChannelField==null?"":waChannelField.getText().toString().trim();
        int quantity;
        try { quantity=Integer.parseInt(waQuantityField.getText().toString().trim()); }
        catch(Exception e) { notice("Jumlah pengikut harus berupa angka."); return; }
        Uri uri=Uri.parse(link);
        String host=uri.getHost()==null?"":uri.getHost().toLowerCase(java.util.Locale.ROOT);
        if(!("http".equals(uri.getScheme())||"https".equals(uri.getScheme())) || !("whatsapp.com".equals(host)||"www.whatsapp.com".equals(host)) || uri.getPath()==null || !uri.getPath().startsWith("/channel/")) {
            notice("Masukkan link Saluran WhatsApp yang valid."); return;
        }
        if(quantity<10||quantity>20000) { notice("Jumlah minimal 10 dan maksimal 20.000."); return; }
        JSONObject body=new JSONObject();
        try { body.put("serviceType","followers"); body.put("channelLink",link); body.put("quantity",quantity); body.put("emoji",JSONObject.NULL); }
        catch(Exception ignored) {}
        network.execute(()->{
            try {
                JSONObject result=apiRequest("create-whatsapp-service-order","POST",body,accessToken);
                walletBalance=result.optDouble("balance",walletBalance);
                mainHandler.post(()->{
                    notice("Pesanan berhasil dibuat.\\nID: "+result.optString("orderId","-")+"\\nTotal: "+rupiah(result.optDouble("total",quantity*75))+"\\nSaldo: "+rupiah(walletBalance));
                    showPage("Dashboard");
                });
            } catch(Exception e) { mainHandler.post(()->notice(e.getMessage())); }
        });
    }

    private void renderLiveChat() {
        title("Live Chat","Percakapan langsung dengan admin RAKXZ STORE");
        LinearLayout panel=card();
        chatStatus=text("Menghubungkan...",12,MUTED,false);
        panel.addView(chatStatus);
        gap(panel,8);
        ScrollView chatScroll=new ScrollView(this);
        chatMessagesContainer=column();
        chatScroll.addView(chatMessagesContainer);
        panel.addView(chatScroll,new LinearLayout.LayoutParams(-1,dp(300)));
        gap(panel,10);
        chatInput=field("Tulis pesan...",1);
        panel.addView(chatInput,new LinearLayout.LayoutParams(-1,dp(50)));
        gap(panel,8);
        panel.addView(button("Kirim Pesan",true,()->sendChatMessage()));
        content.addView(panel);
        activeChatId=getSharedPreferences(PREFS,MODE_PRIVATE).getString("active_chat_id","");
        mainHandler.removeCallbacks(chatPoll);
        ensureChatStarted();
        mainHandler.postDelayed(chatPoll,3000);
    }

    private void ensureChatStarted() {
        if(!activeChatId.isEmpty()) { loadChatMessages(); return; }
        network.execute(()->{
            try {
                JSONObject result=apiRequest("chat-start","POST",new JSONObject(),accessToken);
                activeChatId=result.optString("chatId","");
                getSharedPreferences(PREFS,MODE_PRIVATE).edit().putString("active_chat_id",activeChatId).apply();
                mainHandler.post(()->{ if(chatStatus!=null)chatStatus.setText("Terhubung dengan admin"); loadChatMessages(); });
            } catch(Exception e) { mainHandler.post(()->{ if(chatStatus!=null)chatStatus.setText(e.getMessage()); }); }
        });
    }

    private void loadChatMessages() {
        if(activeChatId.isEmpty()) { ensureChatStarted(); return; }
        network.execute(()->{
            try {
                String query="chat-messages?chatId="+java.net.URLEncoder.encode(activeChatId,"UTF-8");
                JSONObject result=apiRequest(query,"GET",null,accessToken);
                org.json.JSONArray messages=result.optJSONArray("messages");
                mainHandler.post(()->{
                    if(chatMessagesContainer==null || !"Live Chat".equals(currentPage)) return;
                    chatMessagesContainer.removeAllViews();
                    if(messages==null || messages.length()==0) {
                        chatMessagesContainer.addView(text("Belum ada pesan. Mulai percakapan dengan admin.",12,MUTED,false));
                    } else {
                        int start=Math.max(0,messages.length()-60);
                        for(int i=start;i<messages.length();i++) {
                            JSONObject m=messages.optJSONObject(i); if(m==null)continue;
                            boolean admin="admin".equalsIgnoreCase(m.optString("sender",""));
                            LinearLayout bubble=column();pad(bubble,10,8);
                            bubble.setBackground(shape(admin?(dark?Color.rgb(25,43,68):Color.rgb(232,241,255)):(dark?Color.rgb(20,75,120):Color.rgb(219,234,254)),12,0));
                            bubble.addView(text(admin?"ADMIN":"KAMU",10,admin?BLUE:CYAN,true));
                            bubble.addView(text(m.optString("message",""),13,foreground(),false));
                            LinearLayout.LayoutParams bp=new LinearLayout.LayoutParams(-1,-2);bp.bottomMargin=dp(7);
                            chatMessagesContainer.addView(bubble,bp);
                        }
                    }
                    if(chatStatus!=null)chatStatus.setText("Terhubung dengan admin");
                });
            } catch(Exception e) {
                mainHandler.post(()->{ if(chatStatus!=null)chatStatus.setText(e.getMessage()); if(e.getMessage()!=null&&e.getMessage().contains("24 jam")) {activeChatId="";ensureChatStarted();} });
            }
        });
    }

    private void sendChatMessage() {
        String message=chatInput==null?"":chatInput.getText().toString().trim();
        if(message.isEmpty()||activeChatId.isEmpty())return;
        if(message.length()>4000){notice("Pesan maksimal 4000 karakter.");return;}
        JSONObject body=new JSONObject();
        try{body.put("chatId",activeChatId);body.put("message",message);}catch(Exception ignored){}
        network.execute(()->{
            try{
                apiRequest("chat-messages","POST",body,accessToken);
                mainHandler.post(()->{if(chatInput!=null)chatInput.setText("");loadChatMessages();});
            }catch(Exception e){mainHandler.post(()->notice(e.getMessage()));}
        });
    }

    private void buildBottom() {
        bottom=row(); bottom.setBackgroundColor(surface()); bottom.setGravity(Gravity.CENTER);
        String[][] items={{"⌂","Home","Dashboard"},{"▦","Katalog","Katalog"},{"▤","Order","Riwayat"},{"●","Profil","Profil"}};
        for(String[] item:items) {
            LinearLayout cell=column(); cell.setGravity(Gravity.CENTER); pad(cell,4,8);
            int color=currentPage.equals(item[2])?BLUE:MUTED;
            cell.addView(text(item[0],20,color,true));
            cell.addView(text(item[1],10,color,true));
            cell.setOnClickListener(v->showPage(item[2]));
            bottom.addView(cell,new LinearLayout.LayoutParams(0,-2,1));
        }
        root.addView(bottom);
    }
    private void notice(String message) {
        new android.app.AlertDialog.Builder(this).setTitle("RAKXZ STORE").setMessage(message)
            .setPositiveButton("OK",null).show();
    }
    @Override protected void onDestroy() { mainHandler.removeCallbacks(chatPoll); super.onDestroy(); }

    @Override public void onBackPressed() {
        if(!"Dashboard".equals(currentPage)) showPage("Dashboard"); else super.onBackPressed();
    }
}
