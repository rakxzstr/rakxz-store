
(() => {
  if (document.getElementById("rakxzLiveChatWidget")) return;
  if (location.pathname === "/live-chat") return;

  const style = document.createElement("style");

  style.textContent = `
    #rakxzLiveChatWidget {
      position: fixed;
      right: 18px;
      top: 50%;
      transform: translateY(-50%);
      z-index: 99999;
      width: 62px;
      height: 62px;
      display: grid;
      place-items: center;
      padding: 0;
      border: 1px solid #BFDBFE;
      border-radius: 50%;
      background: linear-gradient(145deg, #FFFFFF, #EAF2FF);
      color: #2563EB;
      box-shadow: 0 8px 22px rgba(15,23,42,.2);
      cursor: pointer;
      transition: transform .2s, box-shadow .2s;
      -webkit-tap-highlight-color: transparent;
    }

    #rakxzLiveChatWidget:hover {
      transform: translateY(calc(-50% - 3px));
      box-shadow: 0 12px 26px rgba(37,99,235,.22);
    }

    #rakxzLiveChatWidget:active {
      transform: translateY(-50%) scale(.94);
    }

    #rakxzLiveChatWidget svg {
      width: 34px;
      height: 34px;
      display: block;
    }

    @media(max-width:480px) {
      #rakxzLiveChatWidget {
        right: 12px;
        width: 56px;
        height: 56px;
      }
    }
  `;

  document.head.appendChild(style);

  const button = document.createElement("button");

  button.id = "rakxzLiveChatWidget";
  button.type = "button";
  button.setAttribute("aria-label", "Buka Live Chat");
  button.title = "Live Chat";

  button.innerHTML = `
    <svg viewBox="0 0 24 24" fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true">
      <path
        d="M20 11.5C20 16.194 16.194 20 11.5 20
        C10.15 20 8.87 19.685 7.74 19.13
        L4 20L4.87 16.26
        C4.315 15.13 4 13.85 4 12.5
        C4 7.806 7.806 4 12.5 4
        C16.642 4 20 7.358 20 11.5Z"
        fill="#2563EB"
        stroke="#1E40AF"
        stroke-width="1.3"
        stroke-linejoin="round"
      />
      <path
        d="M8 10H16M8 13.5H13.5"
        stroke="#FFFFFF"
        stroke-width="1.7"
        stroke-linecap="round"
      />
    </svg>
  `;

  button.addEventListener("click", () => {
    if (
      location.pathname === "/admin.html" ||
      location.pathname === "/admin"
    ) {
      document.dispatchEvent(
        new CustomEvent("rakxz:admin-chat-open")
      );
      return;
    }

    window.location.href = "/live-chat.html";
  });

  document.body.appendChild(button);
})();
