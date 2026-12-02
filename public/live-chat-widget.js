
(() => {
  if (document.getElementById("rakxzLiveChatWidget")) return;

  // Jangan tampilkan tombol di halaman ruang chat.
  if (location.pathname === "/live-chat.html") return;

  const style = document.createElement("style");

  style.textContent = `
    #rakxzLiveChatWidget {
      position: fixed;
      right: 18px;
      top: 50%;
      transform: translateY(-50%);
      z-index: 99999;
      width: 58px;
      height: 58px;
      display: grid;
      place-items: center;
      padding: 0;
      border: 1px solid #eeeeee;
      border-radius: 50%;
      background: #ffffff;
      box-shadow: 0 4px 16px rgba(0,0,0,.18);
      cursor: pointer;
      transition: transform .2s, box-shadow .2s;
      -webkit-tap-highlight-color: transparent;
    }

    #rakxzLiveChatWidget:hover {
      transform: translateY(-50%) scale(1.08);
      box-shadow: 0 6px 20px rgba(0,0,0,.23);
    }

    #rakxzLiveChatWidget:active {
      transform: translateY(-50%) scale(.94);
    }

    #rakxzLiveChatWidget svg {
      width: 31px;
      height: 31px;
      display: block;
    }

    @media(max-width:480px) {
      #rakxzLiveChatWidget {
        right: 12px;
        width: 54px;
        height: 54px;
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
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M20 11.5C20 16.194 16.194 20 11.5 20
        C10.15 20 8.87 19.685 7.74 19.13
        L4 20L4.87 16.26
        C4.315 15.13 4 13.85 4 12.5
        C4 7.806 7.806 4 12.5 4
        C16.642 4 20 7.358 20 11.5Z"
        fill="#F3BD36"
        stroke="#222222"
        stroke-width="1.7"
        stroke-linejoin="round"
      />
      <path
        d="M8 10H16M8 13.5H13.5"
        stroke="#222222"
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
