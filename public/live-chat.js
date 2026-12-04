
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

function validSession(session) {
  return !!(
    session &&
    session.chatId &&
    session.orderId &&
    session.token &&
    session.expiresAt &&
    new Date(session.expiresAt).getTime() > Date.now()
  );
}

function showLogin(message = "") {
  $("chatLogin").classList.remove("chat-hidden");
  $("chatRoom").classList.add("chat-hidden");
  $("chatLoginError").textContent = message;
}

function showRoom() {
  $("chatLogin").classList.add("chat-hidden");
  $("chatRoom").classList.remove("chat-hidden");
  $("chatOrderLabel").textContent =
    "ID Order: " + chatSession.orderId;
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
  const response = await fetch(url, options);
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(
      data.error || "Terjadi kesalahan."
    );

    error.status = response.status;
    throw error;
  }

  return data;
}

function buyerHeaders(extra = {}) {
  return {
    ...extra,
    "Authorization": "Bearer " + window.rakxzCurrentAccessToken
  };
}

// ==================================================
// MULAI LIVE CHAT
// ==================================================

async function startChat() {
  const orderId = $("chatOrderId").value.trim();

  if (!orderId) {
    $("chatLoginError").textContent =
      "Masukkan ID Order terlebih dahulu.";
    return;
  }

  const button = $("chatStartButton");

  button.disabled = true;
  button.textContent = "Menghubungkan...";
  $("chatLoginError").textContent = "";

  try {
    const accessToken = await getBuyerAccessToken();

    const previous = JSON.parse(
      localStorage.getItem(SESSION_KEY) || "null"
    );

    const data = await api("/.netlify/functions/chat-start", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + accessToken
      },
      body: JSON.stringify({
        orderId,
        token:
          previous?.orderId === orderId &&
          validSession(previous)
            ? previous.token
            : ""
      })
    });

    chatSession = {
      chatId: data.chatId,
      orderId: data.orderId,
      token: data.token,
      expiresAt: data.expiresAt
    };

    saveSession(chatSession);
    displayedMessages.clear();

    $("chatMessages").replaceChildren();

    showRoom();

    await loadMessages();

    if (messagesTimer) {
      clearInterval(messagesTimer);
    }

    if (chatSession) {
      messagesTimer = setInterval(loadMessages, 3000);
    }

  } catch (error) {
    $("chatLoginError").textContent = error.message;
  } finally {
    button.disabled = false;
    button.textContent = "Mulai Live Chat";
  }
}

// ==================================================
// MEMUAT PESAN
// ==================================================

async function loadMessages() {
  if (loadingMessages) return;

  if (!validSession(chatSession)) {
    endSession(
      "Sesi Live Chat sudah berakhir. Silakan masuk kembali."
    );
    return;
  }

  loadingMessages = true;

  try {
    const accessToken = await getBuyerAccessToken();

    const params = new URLSearchParams({
      chatId: chatSession.chatId
    });

    const data = await api(
      "/.netlify/functions/chat-messages?" + params,
      {
        headers: {
          "x-chat-token": chatSession.token,
          "Authorization": "Bearer " + accessToken
        }
      }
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
      "Terhubung • Sesi berlaku sampai " +
      new Date(chatSession.expiresAt).toLocaleTimeString(
        "id-ID",
        {
          hour: "2-digit",
          minute: "2-digit"
        }
      );

    if (wasAtBottom) {
      container.scrollTop = container.scrollHeight;
    }

  } catch (error) {
    if (error.status === 401) {
      clearSession();
      location.replace("/login.html");
    } else if (
      error.status === 410 ||
      error.status === 403
    ) {
      endSession(error.message);
    } else {
      $("chatSessionStatus").textContent =
        "Menghubungkan kembali...";
    }
  } finally {
    loadingMessages = false;
  }
}

// ==================================================
// MENDAPATKAN URL FILE AMAN
// ==================================================

async function getChatFileUrl(messageId) {
  if (!validSession(chatSession)) {
    throw new Error("Sesi Live Chat sudah berakhir.");
  }

  const accessToken = await getBuyerAccessToken();

  const params = new URLSearchParams({
    chatId: chatSession.chatId,
    messageId
  });

  const response = await fetch(
    "/.netlify/functions/chat-file?" + params,
    {
      headers: {
        "x-chat-token": chatSession.token,
        "Authorization": "Bearer " + accessToken
      }
    }
  );

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(
      data.error || "Gagal membuka file."
    );

    error.status = response.status;
    throw error;
  }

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

        image.onerror = () => {
          image.alt = "Foto tidak dapat ditampilkan";
        };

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

  time.textContent = new Date(
    message.created_at
  ).toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit"
  });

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
    } else if (error.status === 410) {
      endSession(error.message);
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

  if (!message || !validSession(chatSession)) return;

  const button = $("chatSendButton");

  button.disabled = true;

  try {
    const accessToken = await getBuyerAccessToken();

    await api("/.netlify/functions/chat-messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + accessToken
      },
      body: JSON.stringify({
        chatId: chatSession.chatId,
        token: chatSession.token,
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
    } else if (error.status === 410) {
      endSession(error.message);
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
  if (!file || !validSession(chatSession)) return;

  if (file.size > 4 * 1024 * 1024) {
    $("chatMessageStatus").textContent =
      "Ukuran file maksimal 4 MB.";
    return;
  }

  $("chatMessageStatus").textContent =
    "Mengunggah file...";

  try {
    const accessToken = await getBuyerAccessToken();

    const fileData = await new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = () => resolve(reader.result);

      reader.onerror = () => {
        reject(new Error("Gagal membaca file."));
      };

      reader.readAsDataURL(file);
    });

    await api("/.netlify/functions/chat-upload", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + accessToken
      },
      body: JSON.stringify({
        chatId: chatSession.chatId,
        token: chatSession.token,
        fileName: file.name,
        fileType: file.type || "application/octet-stream",
        fileData
      })
    });

    $("chatMessageStatus").textContent =
      "File berhasil dikirim.";

    await loadMessages();

  } catch (error) {
    $("chatMessageStatus").textContent = error.message;

    if (error.status === 401) {
      clearSession();
      location.replace("/login.html");
    } else if (error.status === 410) {
      endSession(error.message);
    }
  }
}

// ==================================================
// AKHIR SESI
// ==================================================

function endSession(message) {
  clearSession();

  $("chatMessages").replaceChildren();
  $("chatSessionStatus").textContent = "";

  showLogin(message);
}

// ==================================================
// EVENT
// ==================================================

$("chatStartButton").addEventListener(
  "click",
  startChat
);

$("chatMessageForm").addEventListener(
  "submit",
  sendMessage
);

$("chatFileInput").addEventListener(
  "change",
  async event => {
    const file = event.target.files[0];

    await uploadFile(file);

    event.target.value = "";
  }
);

$("chatBack").addEventListener("click", () => {
  window.location.href = "/dashboard.html";
});

// ==================================================
// PULIHKAN SESI CHAT
// ==================================================

(async function restoreSession() {
  try {
    const accessToken = await getBuyerAccessToken();

    const saved = JSON.parse(
      localStorage.getItem(SESSION_KEY) || "null"
    );

    if (!validSession(saved)) {
      clearSession();
      showLogin();
      return;
    }

    chatSession = saved;

    showRoom();

    await loadMessages();

    if (chatSession) {
      messagesTimer = setInterval(
        loadMessages,
        3000
      );
    }

  } catch (error) {
    clearSession();

    if (error.message !== "Sesi login berakhir. Silakan login kembali.") {
      showLogin(error.message);
    }
  }
})();
