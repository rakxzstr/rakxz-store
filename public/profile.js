
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const supabase =
  window.rakxzSupabaseClient ||
  createClient(
    window.RAKXZ_SUPABASE_URL,
    window.RAKXZ_SUPABASE_KEY,
    {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    }
  );

window.rakxzSupabaseClient = supabase;

async function fetchWithSessionRefresh(url, options = {}) {
  let response = await fetch(url, options);
  if (response.status !== 401) return response;

  // Perbarui access token sekali sebelum menganggap sesi buyer berakhir.
  const { data, error } = await supabase.auth.refreshSession();
  if (error || !data?.session?.access_token) return response;

  const headers = new Headers(options.headers || {});
  headers.set("Authorization", "Bearer " + data.session.access_token);
  return fetch(url, { ...options, headers });
}

const $ = id => document.getElementById(id);

let currentUser = null;
let accessToken = "";

function message(id, text, success = false) {
  $(id).textContent = text;
  $(id).style.color = success ? "#16803c" : "#d83c2e";
}

async function getSession() {
  const { data, error } = await supabase.auth.getSession();

  if (error || !data?.session) {
    window.location.replace("/login.html");
    return null;
  }

  accessToken = data.session.access_token;
  currentUser = data.session.user;

  return data.session;
}

async function requestProfile(method = "GET", body = null) {
  const response = await fetchWithSessionRefresh(
    "/api/buyer-profile",
    {
      method,
      headers: {
        Authorization: "Bearer " + accessToken,
        ...(body ? { "Content-Type": "application/json" } : {})
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store"
    }
  );

  const raw = await response.text();
  let result;
  try {
    result = raw ? JSON.parse(raw) : {};
  } catch {
    const preview = String(raw || "").replace(/\s+/g, " ").slice(0, 160);
    throw new Error(
      response.status === 404
        ? "API profil tidak ditemukan di Vercel. Periksa deployment terbaru."
        : "Server mengirim respons yang bukan JSON (" + response.status + "). " + preview
    );
  }

  if (response.status === 401) {
    await supabase.auth.signOut();
    window.location.replace("/login.html");
    throw new Error("Sesi login berakhir.");
  }

  if (!response.ok) {
    throw new Error(result.error || "Permintaan gagal.");
  }

  return result;
}

async function loadProfile() {
  try {
    const session = await getSession();
    if (!session) return;

    const result = await requestProfile();

    const profile = result.profile;

    const email = profile.email || currentUser.email || "-";
    const name = profile.display_name || profile.username || email.split("@")[0];
    $("accountEmail").textContent = email;
    $("accountName").textContent = name;
    $("avatar").textContent = name.charAt(0).toUpperCase();

    const stats = result.stats || {};
    const rupiah = value => "Rp" + Number(value || 0).toLocaleString("id-ID");
    $("statBalance").textContent = rupiah(stats.balance);
    $("statDeposit").textContent = rupiah(stats.totalDeposit);
    $("statOrders").textContent = Number(stats.successOrders || 0).toLocaleString("id-ID");

    $("displayName").value = profile.display_name || "";
    $("phoneNumber").value = profile.phone_number || "";
    $("newEmail").value = currentUser.email || "";

  } catch (error) {
    message("profileMessage", error.message);
  }
}

$("profileForm").addEventListener("submit", async event => {
  event.preventDefault();

  const button = $("profileButton");

  button.disabled = true;
  button.textContent = "Menyimpan...";

  try {
    await requestProfile("POST", {
      display_name: $("displayName").value.trim(),
      phone_number: $("phoneNumber").value.trim()
    });

    message(
      "profileMessage",
      "Profil berhasil diperbarui.",
      true
    );

  } catch (error) {
    message("profileMessage", error.message);

  } finally {
    button.disabled = false;
    button.textContent = "Simpan Profil";
  }
});

$("emailForm").addEventListener("submit", async event => {
  event.preventDefault();

  const button = $("emailButton");
  const email = $("newEmail").value.trim().toLowerCase();

  button.disabled = true;
  button.textContent = "Memproses...";

  try {
    const { error } = await supabase.auth.updateUser({
      email
    });

    if (error) throw error;

    message(
      "emailMessage",
      "Permintaan perubahan email berhasil. Periksa email untuk konfirmasi jika diminta.",
      true
    );

  } catch (error) {
    message("emailMessage", error.message);

  } finally {
    button.disabled = false;
    button.textContent = "Ubah Email";
  }
});

$("passwordForm").addEventListener("submit", async event => {
  event.preventDefault();

  const password = $("newPassword").value;
  const confirmation = $("confirmPassword").value;
  const button = $("passwordButton");

  if (password.length < 8) {
    message("passwordMessage", "Password minimal 8 karakter.");
    return;
  }

  if (password !== confirmation) {
    message("passwordMessage", "Konfirmasi password tidak cocok.");
    return;
  }

  button.disabled = true;
  button.textContent = "Memproses...";

  try {
    const { error } = await supabase.auth.updateUser({
      password
    });

    if (error) throw error;

    $("newPassword").value = "";
    $("confirmPassword").value = "";

    message(
      "passwordMessage",
      "Password berhasil diperbarui.",
      true
    );

  } catch (error) {
    message("passwordMessage", error.message);

  } finally {
    button.disabled = false;
    button.textContent = "Ubah Password";
  }
});

$("redeemForm").addEventListener("submit", async event => {
  event.preventDefault();
  const button = $("redeemButton");
  button.disabled = true;
  button.textContent = "Memproses...";
  try {
    const response = await fetchWithSessionRefresh("/api/redeem", {
      method: "POST",
      headers: { Authorization: "Bearer " + accessToken, "Content-Type": "application/json" },
      body: JSON.stringify({ code: $("redeemCode").value.trim() })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Gagal memakai kode.");
    $("redeemCode").value = "";
    message("redeemMessage", "Berhasil! Saldo bertambah Rp" + Number(result.amount).toLocaleString("id-ID") + ".", true);
    window.dispatchEvent(new Event("rakxz:balance-updated"));
    loadProfile();
  } catch (error) {
    message("redeemMessage", error.message);
  } finally {
    button.disabled = false;
    button.textContent = "Pakai Kode";
  }
});

// Tema terang/gelap disimpan oleh rk-ui.js.
function showTheme() {
  for (const button of $("themeSeg").children) {
    button.setAttribute("aria-pressed", String((button.dataset.theme === "dark") === Boolean(window.__rakxzDark)));
  }
}
$("themeSeg").addEventListener("click", event => {
  const button = event.target.closest("button");
  if (!button) return;
  window.__rakxzDark = button.dataset.theme === "dark";
  showTheme();
});
showTheme();

$("accountLogout").addEventListener("click", async () => {
  const { error } = await supabase.auth.signOut();
  if (error) return alert("Gagal keluar dari akun. Silakan coba lagi.");
  sessionStorage.removeItem("rkz_active_order");
  location.replace("/login");
});

// Hanya di aplikasi Android.
if (window.RakxzDownload) {
  $("openWebsite").hidden = false;
  $("openWebsite").onclick = () => window.RakxzDownload.postMessage(JSON.stringify({ url: "https://rakxzstore.my.id" }));
}
// Nomor versi diisi aplikasi setelah halaman selesai dimuat.
const showVersion = () => {
  if (!window.__rakxzVersion) return;
  $("appVersion").textContent = "RAKXZ STORE Android · Versi " + window.__rakxzVersion;
  $("checkVersion").hidden = false;
};
addEventListener("rakxz:app-version", showVersion);
showVersion();
$("checkVersion").onclick = async () => {
  try {
    const latest = await (await fetch("/api/app-version", { cache: "no-store" })).json();
    if (!latest.version) throw new Error();
    alert(latest.version === window.__rakxzVersion
      ? "Aplikasi sudah versi terbaru (" + latest.version + ")."
      : "Versi " + latest.version + " tersedia. Tutup aplikasi lalu buka lagi untuk memperbarui.");
  } catch {
    alert("Versi terbaru belum bisa dicek. Coba lagi nanti.");
  }
};

supabase.auth.onAuthStateChange(event => {
  if (event === "SIGNED_OUT") {
    window.location.replace("/login.html");
  }
});

loadProfile();
