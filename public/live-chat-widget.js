
(() => {
  if (document.getElementById("rakxzLiveChatWidget")) return;
  if (location.pathname === "/live-chat.html") return;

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
      border: 1px solid #ffffff;
      border-radius: 50%;
      background: linear-gradient(145deg, #ffffff, #e8e8e8);
      box-shadow:
        0 7px 0 #c8c8c8,
        0 10px 17px rgba(0,0,0,.25),
        inset 0 3px 5px rgba(255,255,255,.95),
        inset 0 -3px 5px rgba(0,0,0,.08);
      cursor: pointer;
      transition: transform .18s, box-shadow .18s;
      -webkit-tap-highlight-color: transparent;
    }

    #rakxzLiveChatWidget:hover {
      transform: translateY(calc(-50% - 3px));
      box-shadow:
        0 10px 0 #c8c8c8,
        0 14px 20px rgba(0,0,0,.28),
        inset 0 3px 5px rgba(255,255,255,.95),
        inset 0 -3px 5px rgba(0,0,0,.08);
    }

    #rakxzLiveChatWidget:active {
      transform: translateY(calc(-50% + 5px));
      box-shadow:
        0 2px 0 #c8c8c8,
        0 4px 8px rgba(0,0,0,.2),
        inset 0 3px 5px rgba(0,0,0,.08);
    }

    #rakxzLiveChatWidget svg {
      width: 34px;
      height: 34px;
      display: block;
      filter: drop-shadow(0 2px 1px rgba(0,0,0,.2));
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
      <defs>
        <linearGradient id="rakxzChatGradient" x1="5" y1="4" x2="19" y2="21">
          <stop offset="0%" stop-color="#FFE98A"/>
          <stop offset="48%" stop-color="#F5C542"/>
          <stop offset="100%" stop-color="#D99412"/>
        </linearGradient>
      </defs>
      <path
        d="M20 11.5C20 16.194 16.194 20 11.5 20
        C10.15 20 8.87 19.685 7.74 19.13
        L4 20L4.87 16.26
        C4.315 15.13 4 13.85 4 12.5
        C4 7.806 7.806 4 12.5 4
        C16.642 4 20 7.358 20 11.5Z"
        fill="url(#rakxzChatGradient)"
        stroke="#76500C"
        stroke-width="1.3"
        stroke-linejoin="round"
      />
      <path
        d="M8 10H16M8 13.5H13.5"
        stroke="#38270A"
        stroke-width="1.7"
        stroke-linecap="round"
      />
    </svg>
  `;

  button.addEventListener("click", () => {
    if (location.pathname === "/admin.html") {
      window.dispatchEvent(
        new CustomEvent("rakxz:admin-chat-open")
      );
      return;
    }

    window.location.href = "/live-chat.html";
  });

  document.body.appendChild(button);
})();
