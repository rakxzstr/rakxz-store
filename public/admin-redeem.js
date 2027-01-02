// Menu "Create Code" di panel admin.
(() => {
  const $ = id => document.getElementById(id);
  const request = async body => {
    const response = await fetch("/api/admin-redeem", {
      method: body ? "POST" : "GET",
      headers: {
        "x-admin-device-token": localStorage.getItem("rakxz_admin_device_token") || "",
        "x-admin-device-id": localStorage.getItem("rakxz_admin_device_id") || "",
        "Content-Type": "application/json"
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store"
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Permintaan gagal.");
    return data;
  };
  const add = (parent, tag, text, className) => {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    parent.appendChild(node);
    return node;
  };

  async function load() {
    const list = $("codeList");
    try {
      const { codes } = await request();
      list.replaceChildren();
      if (!codes.length) add(list, "p", "Belum ada kode.", "muted");
      for (const code of codes) {
        const row = add(list, "div", "");
        row.style.cssText = "display:flex;gap:10px;align-items:center;justify-content:space-between;padding:10px 0;border-top:1px solid rgba(148,163,184,.25)";
        const info = add(row, "div", "");
        add(info, "b", code.code);
        const expired = Date.parse(code.expires_at) <= Date.now();
        add(info, "p", "Rp" + Number(code.amount).toLocaleString("id-ID") + " · dipakai " + code.used +
          (code.max_claims ? "/" + code.max_claims : "") + " · sampai " +
          new Date(code.expires_at).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }), "hint");
        const state = !code.active ? "Nonaktif" : expired ? "Habis" : "";
        if (state) { add(row, "span", state, "muted"); continue; }
        const button = add(row, "button", "Nonaktifkan", "secondary small");
        button.type = "button";
        button.style.width = "auto";
        button.onclick = async () => {
          button.disabled = true;
          try { await request({ action: "disable", code: code.code }); await load(); }
          catch (error) { $("codeMessage").textContent = error.message; button.disabled = false; }
        };
      }
    } catch (error) {
      list.replaceChildren();
      add(list, "p", error.message, "muted");
    }
  }

  $("refreshCodes").addEventListener("click", load);
  $("codeForm").addEventListener("submit", async event => {
    event.preventDefault();
    const button = $("codeForm").querySelector("button");
    button.disabled = true;
    try {
      await request({
        code: $("codeName").value.trim(),
        amount: Number($("codeAmount").value),
        expires_at: new Date($("codeExpires").value).toISOString(),
        max_claims: $("codeMax").value
      });
      $("codeMessage").textContent = "Kode " + $("codeName").value.trim().toUpperCase() + " berhasil dibuat.";
      $("codeForm").reset();
      await load();
    } catch (error) {
      $("codeMessage").textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });
})();
