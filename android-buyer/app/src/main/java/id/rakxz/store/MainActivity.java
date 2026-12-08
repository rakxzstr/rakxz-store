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
import android.widget.ScrollView;
import android.widget.TextView;

/**
 * RAKXZ STORE native Android buyer app.
 * This Activity deliberately uses Android Views only: no WebView.
 */
public class MainActivity extends Activity {
    private static final int NAVY = Color.rgb(9, 22, 48);
    private static final int BLUE = Color.rgb(37, 99, 235);
    private static final int CYAN = Color.rgb(34, 211, 238);
    private static final int BG = Color.rgb(242, 247, 255);
    private static final int INK = Color.rgb(15, 23, 42);
    private static final int MUTED = Color.rgb(100, 116, 139);
    private LinearLayout root, content, bottom;
    private String currentPage = "Dashboard";
    private boolean dark = false;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(BG);
        getWindow().setNavigationBarColor(Color.WHITE);
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        showPage("Dashboard");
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
        currentPage = page;
        root = column(); root.setBackgroundColor(background());
        setContentView(root);

        LinearLayout header = row(); pad(header,18,13);
        header.setBackgroundColor(surface());
        TextView brand = text("RAKXZ ",18,foreground(),true);
        TextView store = text("STORE",18,BLUE,true);
        LinearLayout brandRow = row(); brandRow.addView(brand); brandRow.addView(store);
        header.addView(brandRow, new LinearLayout.LayoutParams(0,-2,1));
        TextView menu = text("☰",25,BLUE,true); menu.setGravity(Gravity.CENTER);
        header.addView(menu,new LinearLayout.LayoutParams(dp(42),dp(42)));
        menu.setOnClickListener(v -> showPage("Menu"));
        root.addView(header);

        ScrollView scroll = new ScrollView(this);
        content = column(); pad(content,18,18); scroll.addView(content);
        root.addView(scroll,new LinearLayout.LayoutParams(-1,0,1));
        render(page);
        buildBottom();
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
    private void actionCard(String name, String desc, String action, Runnable click) {
        LinearLayout c=card(); c.addView(text(name,16,foreground(),true));
        TextView d=text(desc,13,MUTED,false); LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-1,-2);p.topMargin=dp(6);p.bottomMargin=dp(12);c.addView(d,p);
        c.addView(button(action,true,click));
        LinearLayout.LayoutParams cp=new LinearLayout.LayoutParams(-1,-2);cp.bottomMargin=dp(12);content.addView(c,cp);
    }

    private void render(String page) {
        switch(page) {
            case "Dashboard":
                title("Dashboard","Selamat datang di RAKXZ STORE");
                LinearLayout hero=card(); hero.setBackground(new GradientDrawable(
                    GradientDrawable.Orientation.TL_BR,new int[]{Color.rgb(11,35,83),BLUE,CYAN}));
                hero.addView(text("BELANJA DIGITAL\nLEBIH MUDAH",22,Color.WHITE,true));
                TextView ht=text("Produk digital, layanan, dan fitur dalam satu aplikasi.",13,Color.WHITE,false);
                LinearLayout.LayoutParams hp=new LinearLayout.LayoutParams(-1,-2);hp.topMargin=dp(9);hero.addView(ht,hp);
                LinearLayout.LayoutParams hcp=new LinearLayout.LayoutParams(-1,-2);hcp.bottomMargin=dp(18);content.addView(hero,hcp);
                section("Katalog Produk");
                tile("S","Produk SYAM","Pilih paket dan masa aktif",()->showPage("SYAM"));
                tile("N","NOKOS WhatsApp","Nomor WhatsApp tersedia",()->showPage("NOKOS"));
                tile("W","Layanan WhatsApp","Lihat layanan WhatsApp",()->showPage("Layanan WhatsApp"));
                section("Menu Lainnya");
                tile("＋","Deposit Saldo","Isi saldo akun",()->showPage("Deposit"));
                tile("▤","Riwayat Pesanan","Pantau pesanan kamu",()->showPage("Riwayat"));
                tile("☾","TOOLS ISLAMIC","Al-Qur'an dan jadwal salat",()->showPage("TOOLS ISLAMIC"));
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
                tile("1","Member 1 Hari","Rp3.000",()->showPage("Checkout SYAM"));
                tile("7","Member 7 Hari","Rp15.000",()->showPage("Checkout SYAM"));
                tile("30","Member 30 Hari","Rp25.000",()->showPage("Checkout SYAM"));
                tile("∞","FULL UP PERMANENT","Rp40.000",()->showPage("Checkout SYAM"));
                break;
            case "NOKOS":
                title("NOKOS WhatsApp","Nomor Indonesia");
                actionCard("Nokos WhatsApp Indonesia","Rp5.000 · Ketersediaan stok akan disinkronkan dengan server.","Lanjutkan",()->showPage("Checkout NOKOS"));
                break;
            case "Layanan WhatsApp":
                title("Layanan WhatsApp","Pilih layanan yang tersedia");
                actionCard("Layanan WhatsApp","Daftar layanan dan harga akan dimuat setelah integrasi API.","Lihat layanan",()->showPage("Checkout WhatsApp"));
                break;
            case "Checkout SYAM": case "Checkout NOKOS": case "Checkout WhatsApp":
                title("Checkout",page.replace("Checkout ","")+" · Pesanan");
                addLabel(content,"Informasi pesanan");
                content.addView(text("Koneksi checkout native ke backend sedang dalam tahap integrasi.",14,MUTED,false));
                gap(content,14); content.addView(button("Kembali ke katalog",false,()->showPage("Katalog")));
                break;
            case "Deposit":
                title("Deposit Saldo","Tambah saldo ke akun RAKXZ STORE");
                addLabel(content,"Nominal deposit");
                content.addView(field("Masukkan nominal (Rp)",2),new LinearLayout.LayoutParams(-1,dp(52)));
                gap(content,12);
                content.addView(text("Metode pembayaran dan status deposit akan terhubung ke backend pada tahap integrasi.",13,MUTED,false));
                gap(content,14);content.addView(button("Lanjutkan",true,()->notice("Fitur deposit native sedang diintegrasikan.")));
                break;
            case "Riwayat":
                title("Riwayat Pesanan","Daftar transaksi akun kamu");
                actionCard("Riwayat pesanan","Riwayat akan ditampilkan setelah aplikasi tersambung ke akun.","Muat ulang",()->notice("Integrasi riwayat sedang dikerjakan."));
                break;
            case "Riwayat Deposit":
                title("Riwayat Deposit","Pantau transaksi saldo");
                actionCard("Riwayat deposit","Data deposit akan disinkronkan dengan server.","Muat ulang",()->notice("Integrasi riwayat deposit sedang dikerjakan."));
                break;
            case "Profil":
                title("Profil Saya","Informasi akun RAKXZ STORE");
                actionCard("Akun Buyer","Detail profil dan pengaturan akun akan dimuat dari server.","Pengaturan akun",()->notice("Integrasi profil sedang dikerjakan."));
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
                title("Live Chat","Bantuan RAKXZ STORE");
                content.addView(text("Chat buyer akan diintegrasikan dengan sistem live chat yang sudah tersedia.",14,MUTED,false));
                break;
            case "Menu":
                title("Menu","Navigasi aplikasi");
                String[] pages={"Dashboard","Katalog","Deposit","Riwayat","Riwayat Deposit","TOOLS ISLAMIC","Live Chat","Profil","Pengaturan"};
                for(String p:pages) tile("›",p,"Buka "+p,()->showPage(p));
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
        title(register?"Buat Akun":"Masuk ke Akun","Gunakan akun RAKXZ STORE kamu");
        LinearLayout c=card();
        addLabel(c,"Email atau username");
        EditText identity=field("Masukkan email atau username",1);
        c.addView(identity,new LinearLayout.LayoutParams(-1,dp(52)));
        gap(c,12);
        if(register) {
            addLabel(c,"Nomor handphone");
            c.addView(field("Masukkan nomor handphone",3),new LinearLayout.LayoutParams(-1,dp(52)));
            gap(c,12);
        }
        addLabel(c,"Password");
        c.addView(field("Masukkan password",129),new LinearLayout.LayoutParams(-1,dp(52)));
        if(register) {
            gap(c,12);addLabel(c,"Konfirmasi password");
            c.addView(field("Ulangi password",129),new LinearLayout.LayoutParams(-1,dp(52)));
        }
        gap(c,16);
        c.addView(button(register?"Daftar":"Login",true,()->notice("Autentikasi native sedang disambungkan ke Supabase.")));
        gap(c,8);
        c.addView(button(register?"Sudah punya akun? Login":"Belum punya akun? Daftar",false,()->showPage(register?"Login":"Daftar")));
        content.addView(c);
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
    @Override public void onBackPressed() {
        if(!"Dashboard".equals(currentPage)) showPage("Dashboard"); else super.onBackPressed();
    }
}
