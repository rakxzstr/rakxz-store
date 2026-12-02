
const $ = id => document.getElementById(id);

const SESSION_KEY = "rakxz_live_chat_session";

let chatSession = null;
let messagesTimer = null;
let displayedMessages = new Set();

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
  return session &&
    session.chatId &&
    session.orderId &&
    session.token &&
    session.expiresAt &&
    new Date(session.expiresAt).getTime() > Date.now();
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

async function startChat() {
  const orderId = $("chatOrderId").value.trim();

  if (!orderId) {
    $("chatLoginError").textContent = "Masukkan ID Order terlebih dahulu.";
    return;
  }

  const button = $("chatStartButton");
  button.disabled = true;
  button.textContent = "Menghubungkan...";
  $("chatLoginError").textContent = "";

  try {
    const previous = JSON.parse(
      localStorage.getItem(SESSION_KEY) || "null"
    );

    const data = await api("/.netlify/functions/chat-start", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        orderId,
        token: previous?.orderId === orderId &&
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

    showRoom();
    await loadMessages();

    if (messagesTimer) clearInterval(messagesTimer);
    messagesTimer = setInterval(loadMessages, 3000);

  } catch (error) {
    $("chatLoginError").textContent = error.message;
  } finally {
    button.disabled = false;
    button.textContent = "Mulai Live Chat";
  }
}

async function loadMessages() {
  if (!validSession(chatSession)) {
    endSession("Sesi Live Chat sudah berakhir. Silakan masuk kembali.");
    return;
  }

  try {
    const params = new URLSearchParams({
      chatId: chatSession.chatId,
      token: chatSession.token
    });

    const data = await api(
      "/.netlify/functions/chat-messages?" + params
    );

    const container = $("chatMessages");

    for (const message of data.messages || []) {
      if (displayedMessages.has(message.id)) continue;

      displayedMessages.add(message.id);
      renderMessage(message);
    }

    $("chatSessionStatus").textContent =
      "Terhubung • Sesi berlaku sampai " +
      new Date(chatSession.expiresAt).toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit"
      });

    container.scrollTop = container.scrollHeight;

  } catch (error) {
    if (error.status === 410 || error.status === 403) {
      endSession(error.message);
    } else {
      $("chatSessionStatus").textContent =
        "Menghubungkan kembali...";
    }
  }
}

function renderMessage(message) {
  const container = $("chatMessages");
  const bubble = document.createElement("div");

  bubble.className =
    "chat-message " + (message.sender === "admin" ? "admin" : "buyer");

  if (message.message_type === "file") {
    const link = document.createElement("a");
    link.href = "#";
    link.textContent = "📎 " + (message.file_name || "Lihat file");

    link.addEventListener("click", async event => {
      event.preventDefault();
      await openChatFile(message.id);
    });

    bubble.appendChild(link);

    if ((message.file_type || "").startsWith("image/")) {
      const image = document.createElement("img");
      image.alt = message.file_name || "Foto";
      image.src = awaitFileUrl(message.id);
      image.loading = "lazy";
      bubble.appendChild(image);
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
    { hour: "2-digit", minute: "2-digit" }
  );

  bubble.appendChild(time);
  container.appendChild(bubble);
}

function awaitFileUrl(messageId) {
  const params = new URLSearchParams({
    chatId: chatSession.chatId,
    messageId
  });

  return "/.netlify/functions/chat-file?" + params;
}

async function openChatFile(messageId) {
  try {
    const params = new URLSearchParams({
      chatId: chatSession.chatId,
      messageId
    });

    const response = await fetch(
      "/.netlify/functions/chat-file?" + params,
      {
        headers: {
          "x-chat-token": chatSession.token
        }
      }
    );

    const data = await response.json();

    if (!response.ok) throw new Error(data.error || "Gagal membuka file.");

    window.open(data.url, "_blank", "noopener");

  } catch (error) {
    $("chatMessageStatus").textContent = error.message;
  }
}

async function sendMessage(event) {
  event.preventDefault();

  const input = $("chatMessageInput");
  const message = input.value.trim();

  if (!message || !validSession(chatSession)) return;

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
        token: chatSession.token,
        message
      })
    });

    input.value = "";
    await loadMessages();

  } catch (error) {
    $("chatMessageStatus").textContent = error.message;

    if (error.status === 410) {
      endSession(error.message);
    }
  } finally {
    button.disabled = false;
  }
}

async function uploadFile(file) {
  if (!file || !validSession(chatSession)) return;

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
        token: chatSession.token,
        fileName: file.name,
        fileType: file.type || "application/octet-stream",
        fileData
      })
    });

    $("chatMessageStatus").textContent = "File berhasil dikirim.";
    await loadMessages();

  } catch (error) {
    $("chatMessageStatus").textContent = error.message;
  }
}

function endSession(message) {
  clearSession();
  showLogin(message);
}

$("chatStartButton").addEventListener("click", startChat);
$("chatMessageForm").addEventListener("submit", sendMessage);

$("chatFileInput").addEventListener("change", async event => {
  const file = event.target.files[0];
  await uploadFile(file);
  event.target.value = "";
});

$("chatBack").addEventListener("click", () => {
  window.location.href = "/";
});

// Pulihkan sesi jika halaman dibuka kembali.
(async function restoreSession() {
  try {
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
      messagesTimer = setInterval(loadMessages, 3000);
    }

  } catch {
    clearSession();
    showLogin();
  }
})();
