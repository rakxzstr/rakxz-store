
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

    $("accountEmail").textContent =
      "Email akun: " + (profile.email || currentUser.email || "-");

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

supabase.auth.onAuthStateChange(event => {
  if (event === "SIGNED_OUT") {
    window.location.replace("/login.html");
  }
});

loadProfile();
