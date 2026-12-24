(() => {
  const TOKEN_KEY = "rakxz_admin_device_token";
  const DEVICE_KEY = "rakxz_admin_device_id";
  const token = localStorage.getItem(TOKEN_KEY) || "";
  const deviceId = localStorage.getItem(DEVICE_KEY) || "";
  document.documentElement.style.visibility = "hidden";
  if (!token || !deviceId) { location.replace("/admin"); return; }
  fetch("/api/admin-device-list", {
    method: "GET",
    headers: {"x-admin-device-token": token, "x-admin-device-id": deviceId},
    cache: "no-store"
  }).then(async response => {
    if (response.status === 401) localStorage.removeItem(TOKEN_KEY);
    if (!response.ok) throw new Error("Sesi admin tidak valid.");
    const data = await response.json();
    if (data.error || data.ok === false) throw new Error("Sesi admin tidak valid.");
    document.documentElement.style.visibility = "";
  }).catch(() => {
    // Gangguan jaringan/server tidak menghapus sesi 48 jam; /admin memeriksanya lagi.
    location.replace("/admin");
  });
})();
