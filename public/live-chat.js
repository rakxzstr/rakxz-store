
const $ = id => document.getElementById(id);

const SESSION_KEY = "rakxz_live_chat_session";

let chatSession = null;
let messagesTimer = null;
let displayedMessages = new Set();
let loadingMessages = false;

function saveSession(session) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

function clearSession() {
  localStorage.removeItem(SESSION_KEY);
  chatSession = null;
  displayedMessages.clear();

  if (messagesTimer) {
    clearInterval(messagesTimer);
    messagesTimer = null;
  }
}

function showConnecting(message = "Menghubungkan ke percakapan akun kamu...") {
  $("chatLogin").classList.remove("chat-hidden");
  $("chatRoom").classList.add("chat-hidden");
  $("chatLoginError").textContent = message;
}

function showRoom() {
  $("chatLogin").classList.add("chat-hidden");
  $("chatRoom").classList.remove("chat-hidden");
  $("chatOrderLabel").textContent = "Percakapan dengan Admin";
}

async function getBuyerAccessToken() {
  const client = window.rakxzSupabaseClient;

  if (!client?.auth) {
    throw new Error("Konfigurasi login tidak ditemukan.");
  }

  const { data, error } = await client.auth.getSession();

  if (error || !data?.session?.access_token) {
    clearSession();
    location.replace("/login.html");
    throw new Error("Sesi login berakhir. Silakan login kembali.");
  }

  return data.session.access_token;
}

async function api(url, options = {}) {
  const accessToken = await getBuyerAccessToken();

  const headers = {
    ...(options.headers || {}),
    Authorization: "Bearer " + accessToken
  };

  const response = await fetch(url, {
    ...options,
    headers,
    cache: "no-store"
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(data.error || "Terjadi kesalahan.");
    error.status = response.status;
    throw error;
  }

  return data;
}

// ==================================================
// HUBUNGKAN AKUN KE PERCAKAPAN PERMANEN
// ==================================================

async function startChat() {
  showConnecting();

  try {
    const data = await api("/.netlify/functions/chat-start", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({})
    });

    chatSession = {
      chatId: data.chatId
    };

    saveSession(chatSession);
    displayedMessages.clear();
    $("chatMessages").replaceChildren();

    showRoom();

    await loadMessages();

    if (messagesTimer) clearInterval(messagesTimer);

    messagesTimer = setInterval(loadMessages, 3000);

  } catch (error) {
    if (error.status === 401) {
      clearSession();
      location.replace("/login.html");
      return;
    }

    showConnecting(error.message);
  }
}

// ==================================================
// MEMUAT PESAN
// ==================================================

async function loadMessages() {
  if (loadingMessages || !chatSession?.chatId) return;

  loadingMessages = true;

  try {
    const params = new URLSearchParams({
      chatId: chatSession.chatId
    });

    const data = await api(
      "/.netlify/functions/chat-messages?" + params
    );

    const container = $("chatMessages");

    const wasAtBottom =
      container.scrollHeight -
      container.scrollTop -
      container.clientHeight < 80;

    for (const message of data.messages || []) {
      if (displayedMessages.has(message.id)) continue;

      displayedMessages.add(message.id);
      await renderMessage(message);
    }

    $("chatSessionStatus").textContent =
      "Terhubung dengan admin";

    if (wasAtBottom) {
      container.scrollTop = container.scrollHeight;
    }

  } catch (error) {
    if (error.status === 401) {
      clearSession();
      location.replace("/login.html");
    } else if (error.status === 410 || error.status === 404) {
      clearSession();
      showConnecting(
        "Percakapan ini sudah dihapus karena melewati batas penyimpanan 24 jam. Memulai percakapan baru..."
      );
      await startChat();
    } else {
      $("chatSessionStatus").textContent =
        "Menghubungkan kembali...";
    }
  } finally {
    loadingMessages = false;
  }
}

// ==================================================
// URL FILE AMAN
// ==================================================

async function getChatFileUrl(messageId) {
  if (!chatSession?.chatId) {
    throw new Error("Percakapan tidak ditemukan.");
  }

  const params = new URLSearchParams({
    chatId: chatSession.chatId,
    messageId
  });

  const data = await api(
    "/.netlify/functions/chat-file?" + params
  );

  return data.url;
}

// ==================================================
// MENAMPILKAN PESAN
// ==================================================

async function renderMessage(message) {
  const container = $("chatMessages");
  const bubble = document.createElement("div");

  bubble.className =
    "chat-message " +
    (message.sender === "admin" ? "admin" : "buyer");

  if (message.message_type === "file") {
    const fileName = message.file_name || "Lihat file";

    const link = document.createElement("a");
    link.href = "#";
    link.textContent = "📎 " + fileName;

    link.addEventListener("click", async event => {
      event.preventDefault();
      await openChatFile(message.id);
    });

    bubble.appendChild(link);

    if ((message.file_type || "").startsWith("image/")) {
      try {
        const url = await getChatFileUrl(message.id);
        const image = document.createElement("img");

        image.alt = fileName;
        image.src = url;
        image.loading = "lazy";

        bubble.appendChild(image);
      } catch (error) {
        console.error("Gagal menampilkan foto:", error);
      }
    }
  } else {
    const text = document.createElement("div");
    text.textContent = message.message || "";
    bubble.appendChild(text);
  }

  const time = document.createElement("small");
  time.className = "chat-time";
  time.textContent = new Date(message.created_at).toLocaleTimeString(
    "id-ID",
    {
      hour: "2-digit",
      minute: "2-digit"
    }
  );

  bubble.appendChild(time);
  container.appendChild(bubble);
}

// ==================================================
// MEMBUKA FILE
// ==================================================

async function openChatFile(messageId) {
  try {
    const url = await getChatFileUrl(messageId);
    window.open(url, "_blank", "noopener");
  } catch (error) {
    $("chatMessageStatus").textContent = error.message;

    if (error.status === 401) {
      clearSession();
      location.replace("/login.html");
    }
  }
}

// ==================================================
// MENGIRIM PESAN
// ==================================================

async function sendMessage(event) {
  event.preventDefault();

  const input = $("chatMessageInput");
  const message = input.value.trim();

  if (!message || !chatSession?.chatId) return;

  const button = $("chatSendButton");
  button.disabled = true;

  try {
    await api("/.netlify/functions/chat-messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        chatId: chatSession.chatId,
        message
      })
    });

    input.value = "";
    $("chatMessageStatus").textContent = "";

    await loadMessages();

  } catch (error) {
    $("chatMessageStatus").textContent = error.message;

    if (error.status === 401) {
      clearSession();
      location.replace("/login.html");
    }
  } finally {
    button.disabled = false;
    input.focus();
  }
}

// ==================================================
// MENGIRIM FOTO DAN FILE
// ==================================================

async function uploadFile(file) {
  if (!file || !chatSession?.chatId) return;

  if (file.size > 4 * 1024 * 1024) {
    $("chatMessageStatus").textContent =
      "Ukuran file maksimal 4 MB.";
    return;
  }

  $("chatMessageStatus").textContent = "Mengunggah file...";

  try {
    const fileData = await new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("Gagal membaca file."));

      reader.readAsDataURL(file);
    });

    await api("/.netlify/functions/chat-upload", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        chatId: chatSession.chatId,
        fileName: file.name,
        fileType: file.type || "application/octet-stream",
        fileData
      })
    });

    $("chatMessageStatus").textContent = "File berhasil dikirim.";
    await loadMessages();

  } catch (error) {
    $("chatMessageStatus").textContent = error.message;

    if (error.status === 401) {
      clearSession();
      location.replace("/login.html");
    }
  }
}

// ==================================================
// EVENT
// ==================================================

$("chatMessageForm").addEventListener("submit", sendMessage);

$("chatFileInput").addEventListener("change", async event => {
  const file = event.target.files[0];

  await uploadFile(file);

  event.target.value = "";
});

$("chatBack").addEventListener("click", () => {
  window.location.href = "/dashboard.html";
});

// ==================================================
// MULAI OTOMATIS SETELAH LOGIN
// ==================================================

startChat();
