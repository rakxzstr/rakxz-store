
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

const $ = id => document.getElementById(id);

let currentUser = null;

function showMessage(id, message, success = false) {
  const element = $(id);

  element.textContent = message;
  element.style.color = success ? "#16803c" : "#d83c2e";
}

function setLoading(id, loading, normalText) {
  const button = $(id);

  button.disabled = loading;
  button.textContent = loading ? "Menyimpan..." : normalText;
}

async function loadProfile() {
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    window.location.replace("/login.html");
    return;
  }

  currentUser = data.user;

  const metadata = currentUser.user_metadata || {};

  $("accountEmail").textContent =
    "Email akun: " + (currentUser.email || "-");

  $("displayName").value =
    metadata.display_name ||
    metadata.username ||
    "";

  $("phoneNumber").value =
    metadata.phone_number ||
    metadata.phone ||
    "";

  $("newEmail").value = currentUser.email || "";
}

$("profileForm").addEventListener("submit", async event => {
  event.preventDefault();

  const displayName = $("displayName").value.trim();
  const phoneNumber = $("phoneNumber").value.trim();

  if (!displayName) {
    showMessage("profileMessage", "Nama tampilan wajib diisi.");
    return;
  }

  if (displayName.length > 60) {
    showMessage("profileMessage", "Nama tampilan terlalu panjang.");
    return;
  }

  setLoading("profileButton", true, "Simpan Profil");
  showMessage("profileMessage", "");

  try {
    const { data, error } = await supabase.auth.updateUser({
      data: {
        display_name: displayName,
        phone_number: phoneNumber
      }
    });

    if (error) throw error;

    currentUser = data.user;

    showMessage(
      "profileMessage",
      "Profil berhasil diperbarui.",
      true
    );

  } catch (error) {
    showMessage("profileMessage", error.message);
  } finally {
    setLoading("profileButton", false, "Simpan Profil");
  }
});

$("emailForm").addEventListener("submit", async event => {
  event.preventDefault();

  const newEmail = $("newEmail").value.trim().toLowerCase();

  if (!newEmail) {
    showMessage("emailMessage", "Email baru wajib diisi.");
    return;
  }

  if (newEmail === currentUser.email) {
    showMessage("emailMessage", "Email tidak berubah.", true);
    return;
  }

  setLoading("emailButton", true, "Ubah Email");
  showMessage("emailMessage", "");

  try {
    const { error } = await supabase.auth.updateUser({
      email: newEmail
    });

    if (error) throw error;

    showMessage(
      "emailMessage",
      "Permintaan perubahan email berhasil. Periksa email baru untuk konfirmasi jika diminta oleh Supabase.",
      true
    );

  } catch (error) {
    showMessage("emailMessage", error.message);
  } finally {
    setLoading("emailButton", false, "Ubah Email");
  }
});

$("passwordForm").addEventListener("submit", async event => {
  event.preventDefault();

  const password = $("newPassword").value;
  const confirmation = $("confirmPassword").value;

  if (password.length < 8) {
    showMessage(
      "passwordMessage",
      "Password minimal 8 karakter."
    );
    return;
  }

  if (password !== confirmation) {
    showMessage(
      "passwordMessage",
      "Konfirmasi password tidak cocok."
    );
    return;
  }

  setLoading("passwordButton", true, "Ubah Password");
  showMessage("passwordMessage", "");

  try {
    const { error } = await supabase.auth.updateUser({
      password
    });

    if (error) throw error;

    $("newPassword").value = "";
    $("confirmPassword").value = "";

    showMessage(
      "passwordMessage",
      "Password berhasil diperbarui.",
      true
    );

  } catch (error) {
    showMessage("passwordMessage", error.message);
  } finally {
    setLoading("passwordButton", false, "Ubah Password");
  }
});

supabase.auth.onAuthStateChange(event => {
  if (event === "SIGNED_OUT") {
    window.location.replace("/login.html");
  }
});

loadProfile();
