(() => {
  const menu = document.getElementById("toolsView");
  if (!menu) return;

  const routes = {
    openYtDownloader: "ytDownloaderView",
    openInstagramDownloader: "instagramDownloaderView",
    openImageUpscale: "imageUpscaleView",
    openHdImage: "hdImageView",
    openRemoveBackground: "removeBackgroundView",
    openWmp1: "wmp1View",
    openWmp2: "wmp2View",
    openTtqc: "ttqcView",
    openBrat: "bratView",
    openSpotifyDownloader: "spotifyInfoView",
    openPinterestInfo: "pinterestInfoView",
    openQcwa: "qcwaView",
    openFakeCall: "fakeCallView",
    openIqc: "iqcView",
    openNokia: "nokiaView",
    openTikTokDownloader: "tiktokDownloaderView"
  };

  const views = Object.values(routes)
    .map(id => document.getElementById(id))
    .filter(Boolean);

  function show(view) {
    menu.classList.add("hidden");
    views.forEach(item => item.classList.add("hidden"));
    view.classList.remove("hidden");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function showMenu() {
    views.forEach(item => item.classList.add("hidden"));
    menu.classList.remove("hidden");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  Object.entries(routes).forEach(([buttonId, viewId]) => {
    const button = document.getElementById(buttonId);
    const view = document.getElementById(viewId);
    if (button && view) button.addEventListener("click", () => show(view));
  });

  document.querySelectorAll(".backMediaTools").forEach(button => {
    button.addEventListener("click", showMenu);
  });

  document.getElementById("backTikTokTools")?.addEventListener("click", showMenu);

  // Tombol panah melayang global: dari subhalaman kembali ke daftar Tools.
  window.rakxzHandleGlobalBack = () => {
    const activeSubview = views.find(view => !view.classList.contains("hidden"));
    if (!activeSubview) return false;
    showMenu();
    return true;
  };

  // Pastikan halaman mandiri selalu mulai dari daftar Tools.
  showMenu();
})();