
(() => {
  const $ = id => document.getElementById(id);

  let selectedChat = null;
  let chatListTimer = null;
  let messageTimer = null;
  let loading = false;
  let displayedMessages = new Set();
  let panelInstalled = false;
  let selectionVersion = 0;

  function getAdminKey() {
    return (
      sessionStorage.getItem("rakxz_admin_key") ||
      localStorage.getItem("rakxz_admin_key") ||
      ""
    );
  }

  async function request(url, options = {}) {
    const key = getAdminKey();

    if (!key) {
      throw new Error("Sesi admin tidak ditemukan. Silakan login ulang.");
    }

    const headers = {
      ...(options.headers || {}),
      "x-admin-password": key
    };

    if (options.body && !headers["Content-Type"]) {
      headers["Content-Type"] = "application/json";
    }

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

  function installChatPanel() {
    const mount = $("adminChatMount");

    if (!mount) return;

    if (panelInstalled) {
      loadChatList();
      return;
    }

    panelInstalled = true;

    const panel = document.createElement("section");
    panel.className = "panel";
    panel.id = "adminLiveChatPanel";

    panel.innerHTML = `
      <div class="section-head">
        <div>
          <h2>Live Chat Buyer</h2>
          <p class="muted">Layani pesan buyer secara langsung.</p>
        </div>
        <button type="button" class="secondary small" id="adminChatRefresh">
          Refresh
        </button>
      </div>

      <div class="admin-chat-layout">
        <div class="admin-chat-list">
          <b>Daftar Percakapan</b>
          <div id="adminChatList">
            <p class="muted">Memuat percakapan...</p>
          </div>
        </div>

        <div class="admin-chat-conversation">
          <div class="admin-chat-heading" id="adminChatHeading">
            Pilih percakapan buyer
          </div>

          <div class="admin-chat-messages" id="adminChatMessages">
            <p class="muted">Pilih percakapan untuk melihat pesan.</p>
          </div>

          <p class="hint" id="adminChatStatus"></p>

          <form id="adminChatForm" class="admin-chat-compose">
            <label class="admin-chat-attach" title="Kirim foto atau file">
              📎
              <input type="file" id="adminChatFile" hidden
                accept="image/jpeg,image/png,image/webp,image/gif,application/pdf,text/plain,application/zip,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet">
            </label>

            <input type="text" id="adminChatInput"
              placeholder="Tulis balasan..."
              maxlength="4000" autocomplete="off" disabled>

            <button type="submit" id="adminChatSend" disabled>
              Kirim
            </button>
          </form>
        </div>
      </div>
    `;

    const style = document.createElement("style");

    style.textContent = `
      .admin-chat-layout {
        display:grid;
        grid-template-columns:minmax(130px,220px) 1fr;
        gap:12px;
        min-height:440px;
      }

      .admin-chat-list,
      .admin-chat-conversation {
        min-width:0;
        border:1px solid #eee;
        border-radius:12px;
        padding:10px;
        background:#fff;
      }

      .admin-chat-list {
        overflow-y:auto;
        max-height:470px;
      }

      .admin-chat-item {
        display:block;
        width:100%;
        text-align:left;
        padding:11px;
        border:1px solid #eee;
        border-radius:10px;
        background:#fff;
        margin-top:8px;
        cursor:pointer;
        overflow-wrap:anywhere;
      }

      .admin-chat-item.active {
        background:#fff2ce;
        border-color:#e5b83e;
      }

      .admin-chat-item strong,
      .admin-chat-item small {
        display:block;
      }

      .admin-chat-item small {
        color:#777;
        margin-top:4px;
      }

      .admin-chat-heading {
        font-weight:800;
        padding:5px 0 12px;
        border-bottom:1px solid #eee;
        overflow-wrap:anywhere;
      }

      .admin-chat-messages {
        height:310px;
        overflow-y:auto;
        display:flex;
        flex-direction:column;
        gap:10px;
        padding:12px 2px;
      }

      .admin-chat-bubble {
        max-width:85%;
        padding:10px 12px;
        border-radius:12px;
        overflow-wrap:anywhere;
        font-size:13px;
        line-height:1.5;
      }

      .admin-chat-bubble.buyer {
        align-self:flex-start;
        background:#f1f1f1;
        color:#222;
      }

      .admin-chat-bubble.admin {
        align-self:flex-end;
        background:#ffe7a3;
        color:#222;
      }

      .admin-chat-bubble img {
        display:block;
        max-width:100%;
        max-height:180px;
        border-radius:8px;
        margin-top:7px;
      }

      .admin-chat-bubble a {
        color:#1769aa;
        font-weight:bold;
      }

      .admin-chat-time {
        display:block;
        font-size:10px;
        opacity:.65;
        margin-top:5px;
      }

      .admin-chat-compose {
        display:flex;
        gap:7px;
        align-items:center;
        border-top:1px solid #eee;
        padding-top:10px;
      }

      .admin-chat-compose input[type="text"] {
        flex:1;
        min-width:0;
      }

      .admin-chat-compose button {
        border:0;
        border-radius:9px;
        padding:10px 13px;
        background:#f3bd36;
        font-weight:bold;
        cursor:pointer;
      }

      .admin-chat-compose button:disabled {
        opacity:.5;
        cursor:not-allowed;
      }

      .admin-chat-attach {
        font-size:22px;
        cursor:pointer;
      }

      @media(max-width:600px) {
        .admin-chat-layout {
          grid-template-columns:1fr;
        }

        .admin-chat-list {
          max-height:190px;
        }

        .admin-chat-messages {
          height:300px;
        }
      }
    `;

    document.head.appendChild(style);
    mount.appendChild(panel);

    $("adminChatRefresh").addEventListener("click", loadChatList);
    $("adminChatForm").addEventListener("submit", sendAdminMessage);

    $("adminChatFile").addEventListener("change", async event => {
      const file = event.target.files[0];
      await uploadAdminFile(file);
      event.target.value = "";
    });

    loadChatList();

    if (chatListTimer) clearInterval(chatListTimer);
    chatListTimer = setInterval(loadChatList, 5000);
  }

  async function loadChatList() {
    if (!getAdminKey()) return;

    try {
      const data = await request("/.netlify/functions/chat-admin-list");
      const container = $("adminChatList");

      if (!container) return;

      container.replaceChildren();

      const chats = data.chats || [];

      if (!chats.length) {
        const empty = document.createElement("p");
        empty.className = "muted";
        empty.textContent = "Belum ada percakapan aktif.";
        container.appendChild(empty);
        return;
      }

      for (const chat of chats) {
        const button = document.createElement("button");
        button.type = "button";
        button.className =
          "admin-chat-item" +
          (selectedChat?.id === chat.id ? " active" : "");

        const title = document.createElement("strong");
        title.textContent = chat.order_id;

        const preview = document.createElement("small");
        const latest = chat.latest_message;

        preview.textContent = latest
          ? latest.message_type === "file"
            ? "📎 " + (latest.file_name || "File")
            : latest.message || "Pesan"
          : "Belum ada pesan";

        const time = document.createElement("small");
        time.textContent = new Date(
          chat.last_message_at || chat.started_at
        ).toLocaleString("id-ID");

        button.append(title, preview, time);
        button.addEventListener("click", () => selectChat(chat));

        container.appendChild(button);
      }

      if (selectedChat && !chats.some(chat => chat.id === selectedChat.id)) {
        clearSelectedChat();
      }

    } catch (error) {
      console.error("ADMIN CHAT LIST:", error);

      if ($("adminChatList")) {
        $("adminChatList").textContent = error.message;
      }
    }
  }

  async function selectChat(chat) {
    selectedChat = chat;
    selectionVersion++;
    displayedMessages.clear();

    $("adminChatHeading").textContent =
      "Percakapan: " + chat.order_id;

    $("adminChatMessages").replaceChildren();
    $("adminChatInput").disabled = false;
    $("adminChatSend").disabled = false;
    $("adminChatStatus").textContent = "";

    if (messageTimer) clearInterval(messageTimer);

    await loadSelectedMessages();

    messageTimer = setInterval(loadSelectedMessages, 3000);
    await loadChatList();
  }

  function clearSelectedChat() {
    selectedChat = null;
    selectionVersion++;
    displayedMessages.clear();

    if (messageTimer) {
      clearInterval(messageTimer);
      messageTimer = null;
    }

    $("adminChatHeading").textContent = "Pilih percakapan buyer";
    $("adminChatMessages").textContent = "Percakapan tidak lagi aktif.";
    $("adminChatInput").disabled = true;
    $("adminChatSend").disabled = true;
  }

  async function loadSelectedMessages() {
    if (!selectedChat || loading) return;

    loading = true;

    const chatId = selectedChat.id;
    const version = selectionVersion;

    try {
      const params = new URLSearchParams({ chatId });

      const data = await request(
        "/.netlify/functions/chat-messages?" + params
      );

      if (
        !selectedChat ||
        selectedChat.id !== chatId ||
        selectionVersion !== version
      ) return;

      for (const message of data.messages || []) {
        if (displayedMessages.has(message.id)) continue;

        try {
          await renderAdminMessage(message, chatId, version);

          if (selectionVersion === version) {
            displayedMessages.add(message.id);
          }
        } catch (error) {
          console.error("Gagal menampilkan pesan:", error);
        }
      }

      if (selectionVersion === version) {
        const container = $("adminChatMessages");
        container.scrollTop = container.scrollHeight;
        $("adminChatStatus").textContent = "";
      }

    } catch (error) {
      $("adminChatStatus").textContent = error.message;

      if (error.status === 410 && selectionVersion === version) {
        clearSelectedChat();
      }

    } finally {
      loading = false;
    }
  }

  async function getAdminFileUrl(messageId, chatId) {
    const params = new URLSearchParams({
      chatId,
      messageId
    });

    const data = await request(
      "/.netlify/functions/chat-file?" + params
    );

    return data.url;
  }

  async function renderAdminMessage(message, chatId, version) {
    const container = $("adminChatMessages");
    const bubble = document.createElement("div");

    bubble.className =
      "admin-chat-bubble " +
      (message.sender === "admin" ? "admin" : "buyer");

    if (message.message_type === "file") {
      const url = await getAdminFileUrl(message.id, chatId);

      if (selectionVersion !== version) return;

      if ((message.file_type || "").startsWith("image/")) {
        const image = document.createElement("img");
        image.src = url;
        image.alt = message.file_name || "Foto";
        image.loading = "lazy";
        bubble.appendChild(image);
      }

      const link = document.createElement("a");
      link.href = url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "📎 " + (message.file_name || "Lihat file");

      bubble.appendChild(link);

    } else {
      const text = document.createElement("div");
      text.textContent = message.message || "";
      bubble.appendChild(text);
    }

    const time = document.createElement("small");
    time.className = "admin-chat-time";
    time.textContent = new Date(
      message.created_at
    ).toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit"
    });

    bubble.appendChild(time);

    if (selectionVersion === version) {
      container.appendChild(bubble);
    }
  }

  async function sendAdminMessage(event) {
    event.preventDefault();

    if (!selectedChat) return;

    const input = $("adminChatInput");
    const sendButton = $("adminChatSend");
    const message = input.value.trim();

    if (!message) return;

    const chatId = selectedChat.id;

    sendButton.disabled = true;

    try {
      await request("/.netlify/functions/chat-messages", {
        method: "POST",
        body: JSON.stringify({
          chatId,
          message
        })
      });

      if (selectedChat?.id === chatId) {
        input.value = "";
        await loadSelectedMessages();
        await loadChatList();
      }

    } catch (error) {
      $("adminChatStatus").textContent = error.message;

    } finally {
      sendButton.disabled = !selectedChat;
      input.focus();
    }
  }

  async function uploadAdminFile(file) {
    if (!file || !selectedChat) return;

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/gif",
      "application/pdf",
      "text/plain",
      "application/zip",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    ];

    if (!allowedTypes.includes(file.type)) {
      $("adminChatStatus").textContent =
        "Jenis file tidak didukung.";
      return;
    }

    if (file.size > 4 * 1024 * 1024) {
      $("adminChatStatus").textContent =
        "Ukuran file maksimal 4 MB.";
      return;
    }

    const chatId = selectedChat.id;
    const version = selectionVersion;

    $("adminChatStatus").textContent = "Mengunggah file...";

    try {
      const fileData = await new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(
          new Error("Gagal membaca file.")
        );

        reader.readAsDataURL(file);
      });

      await request("/.netlify/functions/chat-upload", {
        method: "POST",
        body: JSON.stringify({
          chatId,
          fileName: file.name,
          fileType: file.type,
          fileData
        })
      });

      if (selectedChat?.id === chatId && selectionVersion === version) {
        $("adminChatStatus").textContent = "File berhasil dikirim.";
        await loadSelectedMessages();
        await loadChatList();
      }

    } catch (error) {
      $("adminChatStatus").textContent = error.message;
    }
  }

  document.addEventListener("rakxz:admin-chat-open", () => {
    installChatPanel();
  });

})();
