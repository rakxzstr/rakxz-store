// Struk pembayaran bertema neobrutalism, dipakai halaman toko.
(() => {
  const X = "html:not(#_):not(#__):not(#___) body";
  const P = X + " .rk-wrap";
  const style = document.createElement("style");
  style.textContent = `
  ${P}{max-width:440px;margin:0 auto;text-align:left;font-family:"Plus Jakarta Sans",system-ui,sans-serif;padding:8px 6px 72px 0}
  ${P} *{box-sizing:border-box;color:#14141a!important;text-shadow:none!important;letter-spacing:0!important;text-transform:none!important}
  ${P} .rk-head{text-align:center;margin:0 0 16px}
  ${P} .rk-mark{display:grid;place-items:center;width:64px;height:64px;margin:0 auto 12px;border-radius:50%;background:#43d17a;border:2px solid #14141a;box-shadow:3px 3px 0 #14141a;font-size:32px;font-weight:800;line-height:1}
  ${P} .rk-head h2{margin:0;font-size:22px;font-weight:800;line-height:1.25}
  ${P} .rk-head p{margin:6px 0 0;font-size:13px;line-height:1.6;color:#4a4a55!important}
  ${P}.rk-bad .rk-mark{background:#ff7a70}
  ${P} .rk-paper{background:#fff!important;border:2px solid #14141a;border-radius:16px;box-shadow:5px 5px 0 #14141a;overflow:hidden}
  ${P} .rk-brand{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:12px 16px;background:#ffd84d!important;border-bottom:2px solid #14141a;font-weight:800;font-size:14px}
  ${P} .rk-brand span{font-size:11px;font-weight:700}
  ${P} .rk-total{text-align:center;padding:16px;border-bottom:2px dashed #14141a}
  ${P} .rk-total span{display:block;font-size:12px;color:#4a4a55!important}
  ${P} .rk-total strong{display:block;margin:2px 0 8px;font-size:30px;font-weight:800;line-height:1.2}
  ${P} .rk-status{display:inline-block;padding:4px 12px;border:1.5px solid #14141a;border-radius:99px;background:#bff0cf!important;font-size:12px;font-style:normal;font-weight:700}
  ${P}.rk-wait .rk-status{background:#ffe58a!important}
  ${P}.rk-bad .rk-status{background:#ffc1bc!important}
  ${P} .rk-rows{margin:0;padding:6px 16px}
  ${P} .rk-row{display:flex;justify-content:space-between;align-items:flex-start;gap:14px;padding:9px 0;border-bottom:1px solid #e4e2da;font-size:13px;line-height:1.5}
  ${P} .rk-row:last-child{border-bottom:0}
  ${P} .rk-row dt{flex:0 0 auto;margin:0;color:#4a4a55!important;font-weight:500}
  ${P} .rk-row dd{margin:0;min-width:0;text-align:right;font-weight:700;overflow-wrap:anywhere}
  ${P} .rk-note{margin:0;padding:12px 16px;border-top:2px dashed #14141a;background:#f5f3ec!important;font-size:12px;line-height:1.7;text-align:center}
  ${P} .rk-actions{display:grid;gap:12px;margin-top:18px}
  ${P} .rk-actions :is(a,button){display:flex!important;justify-content:center;align-items:center;width:100%!important;min-height:46px;margin:0!important;padding:11px 14px!important;border:2px solid #14141a!important;border-radius:12px!important;box-shadow:3px 3px 0 #14141a!important;background:#fff!important;font:700 14px "Plus Jakarta Sans",system-ui,sans-serif!important;text-decoration:none;cursor:pointer}
  ${P}:not(#____) .rk-actions .rk-main,${P}:not(#____) .rk-actions .rk-main *{background:#2450d6!important;color:#fff!important}
  ${X} #successPanel.has-receipt>:is(.success-mark,h2,p.muted,#finalOrderId,#copyOrder,#liveOrderStatus,#loginResult,.actions){display:none!important}
  ${X} #successPanel.has-receipt{background:transparent!important;border:0!important;box-shadow:none!important;padding:8px 4px!important}
  ${X} #successPanel.has-receipt #paymentDetails{background:transparent!important;border:0!important;box-shadow:none!important;padding:0!important}
  ${X} .wa-service-panel:has(#waOrderSuccess:not(.hidden))>:not(#waOrderSuccess){display:none!important}
  ${X} .wa-service-panel:has(#waOrderSuccess:not(.hidden)){background:transparent!important;border:0!important;box-shadow:none!important;padding:8px 4px!important}
  ${X} #waOrderSuccess{background:transparent!important;border:0!important;box-shadow:none!important;padding:0!important}
  ${X}:not(#____):not(#_____) .game-checkout-panel{background:transparent!important;border:0!important;box-shadow:none!important;padding:8px 4px 72px!important}
  ${X} .game-checkout-panel>:is(.eyebrow,h2,.game-subtitle){display:none!important}
  ${X} #gameCheckoutReceipt{display:block!important;background:transparent!important;border:0!important;box-shadow:none!important;padding:0!important;margin:0!important}
  ${X} #gameCheckoutReceipt .rk-wrap{padding-bottom:0}
  ${X} #gameCheckoutMessage{max-width:434px;margin:12px auto!important;text-align:center}
  ${X}:not(#____) #gameCheckoutPayButton{display:flex!important;justify-content:center;align-items:center;width:calc(100% - 6px)!important;max-width:434px;min-height:48px;margin:6px auto 0!important;border:2px solid #14141a!important;border-radius:12px!important;box-shadow:3px 3px 0 #14141a!important;background:#2450d6!important;color:#fff!important;font:800 15px "Plus Jakarta Sans",system-ui,sans-serif!important}
  `;
  document.head.appendChild(style);

  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = String(text);
    return node;
  };

  // tone: "ok" | "wait" | "bad". actions: [{label, href, onClick, main}]
  window.rakxzReceipt = (container, data) => {
    const wrap = el("div", "rk-wrap" + (data.tone && data.tone !== "ok" ? " rk-" + data.tone : ""));
    const head = el("div", "rk-head");
    if (data.mark !== false) head.append(el("div", "rk-mark", data.tone === "bad" ? "✕" : "✓"));
    head.append(el("h2", "", data.title));
    if (data.subtitle) head.append(el("p", "", data.subtitle));

    const paper = el("div", "rk-paper");
    const brand = el("div", "rk-brand", "RAKXZ STORE");
    brand.append(el("span", "", data.kind || "Struk pembelian"));
    const total = el("div", "rk-total");
    total.append(el("span", "", data.totalLabel || "Total dibayar"), el("strong", "", data.total), el("em", "rk-status", data.status));
    const list = el("dl", "rk-rows");
    for (const [label, value] of data.rows) {
      if (value === undefined || value === null || value === "") continue;
      const row = el("div", "rk-row");
      row.append(el("dt", "", label), el("dd", "", value));
      list.append(row);
    }
    paper.append(brand, total, list);
    if (data.note) paper.append(el("p", "rk-note", data.note));

    const actions = el("div", "rk-actions");
    const add = ({ label, href, onClick, main, external }) => {
      const node = el(href ? "a" : "button", main ? "rk-main" : "", label);
      if (href) { node.href = href; if (external) { node.target = "_blank"; node.rel = "noopener noreferrer"; } }
      else node.type = "button";
      if (onClick) node.addEventListener("click", () => onClick(node));
      actions.append(node);
    };
    (data.actions || []).forEach(add);
    if (data.orderId) add({ label: "Salin ID Order", onClick: async button => {
      try { await navigator.clipboard.writeText(data.orderId); button.textContent = "ID Order tersalin"; }
      catch { button.textContent = data.orderId; }
    } });

    wrap.append(head, paper);
    if (actions.childElementCount) wrap.append(actions);
    container.replaceChildren(wrap);
    container.closest("#successPanel")?.classList.add("has-receipt");
    return wrap;
  };
})();
