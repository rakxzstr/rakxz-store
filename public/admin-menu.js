
(() => {
  const $ = id => document.getElementById(id);

  const toggle = $("adminMenuToggle");
  const menu = $("adminMenu");

  if (!toggle || !menu) return;

  function openMenu() {
    menu.classList.add("open");
    toggle.setAttribute("aria-expanded", "true");
    toggle.textContent = "✕";
  }

  function closeMenu() {
    menu.classList.remove("open");
    toggle.setAttribute("aria-expanded", "false");
    toggle.textContent = "☰";
  }

  function showView(viewId) {
    document.querySelectorAll(".admin-view").forEach(view => {
      view.classList.toggle("active", view.id === viewId);
    });

    menu.querySelectorAll("[data-admin-view]").forEach(button => {
      button.classList.toggle(
        "active",
        button.dataset.adminView === viewId
      );
    });

    closeMenu();

    if (viewId === "codesView") {
      $("refreshCodes")?.click();
    }
    if (viewId === "stockView") {
      $("refreshNokosStockList")?.click();
    }
    if (viewId === "buyersView") {
      $("buyerAccountsRefresh")?.click();
    }
    if (viewId === "devicesView") {
      $("refreshAdminDevices")?.click();
    }}

  toggle.addEventListener("click", () => {
    if (menu.classList.contains("open")) {
      closeMenu();
    } else {
      openMenu();
    }
  });

  menu.addEventListener("click", event => {
    const button = event.target.closest("[data-admin-view]");

    if (!button) return;

    showView(button.dataset.adminView);
  });

  document.querySelectorAll(
    ".admin-back-button[data-admin-view]"
  ).forEach(button => {
    button.addEventListener("click", () => {
      showView(button.dataset.adminView);
    });
  });

  document.addEventListener("click", event => {
    if (
      !menu.contains(event.target) &&
      !toggle.contains(event.target)
    ) {
      closeMenu();
    }
  });

  // Setelah login, tampilkan dashboard utama.
  const observer = new MutationObserver(() => {
    const dashboard = $("dashboard");

    if (
      dashboard &&
      !dashboard.classList.contains("hidden")
    ) {
      showView("dashboardView");
    }
  });

  observer.observe($("dashboard"), {
    attributes: true,
    attributeFilter: ["class"]
  });

})();
