// Halaman admin hanya terbuka kalau izin lokasi aktif dan titik GPS cukup akurat.
// Titik lokasi hanya dipakai di perangkat ini, tidak dikirim atau disimpan.
(() => {
  if (window.rakxzAdminLocation) return;
  const MAX_ACCURACY = 500; // meter
  const root = document.documentElement;
  const gate = document.createElement('div');
  gate.id = 'rk-gate';
  gate.setAttribute('role', 'alertdialog');
  gate.setAttribute('aria-labelledby', 'rk-gate-title');
  gate.innerHTML = `<style>
#rk-gate{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:22px;box-sizing:border-box;background:#071426;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;text-align:center}
#rk-gate section{width:min(400px,100%);box-sizing:border-box;padding:28px 22px;border-radius:18px;border:1px solid #1e3a5f;background:#0d213d}
#rk-gate svg{width:58px;height:58px;color:#60a5fa}
#rk-gate h1{margin:14px 0 8px;font-size:20px;color:#f8fbff!important}
#rk-gate p{margin:0;font-size:14px;line-height:1.65;color:#bfd3ee!important}
#rk-gate button{width:100%;margin-top:20px;min-height:46px;border:0;border-radius:12px;background:#1e88e5!important;color:#fff!important;font:700 14px system-ui,sans-serif;cursor:pointer}
</style><section>
<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.1-7-11.5a7 7 0 0 1 14 0C19 14.9 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/></svg>
<h1 id="rk-gate-title">Lokasi wajib aktif</h1>
<p id="rk-gate-text"></p>
<button type="button">Aktifkan lokasi</button>
</section>`;
  root.appendChild(gate);
  const text = gate.querySelector('#rk-gate-text');
  const button = gate.querySelector('button');
  const lockPage = locked => { if (document.body) document.body.inert = locked; };

  let unlock;
  window.rakxzAdminLocation = new Promise(resolve => { unlock = resolve; });
  let watch = null;

  const block = message => {
    text.textContent = message;
    if (!gate.isConnected) root.appendChild(gate);
    lockPage(true);
  };
  const found = position => {
    const accuracy = Math.round(position.coords.accuracy);
    if (accuracy > MAX_ACCURACY) {
      block(`Titik lokasi belum akurat (±${accuracy} m, maksimal ±${MAX_ACCURACY} m). Aktifkan GPS atau Wi-Fi dan lokasi akurat, lalu tunggu sebentar.`);
      return;
    }
    gate.remove();
    lockPage(false);
    unlock(position);
  };
  const failed = error => {
    block(error.code === 1
      ? 'Izin lokasi ditolak. Buka pengaturan situs di browser, ubah Lokasi menjadi Izinkan, lalu muat ulang halaman ini.'
      : 'Lokasi belum terbaca. Pastikan GPS atau layanan lokasi perangkat menyala, lalu coba lagi.');
  };
  const ask = () => {
    block('Halaman admin hanya bisa dibuka dengan lokasi akurat. Pilih "Izinkan" saat browser meminta izin lokasi.');
    if (!navigator.geolocation) {
      block('Browser ini tidak mendukung lokasi. Buka halaman admin di Chrome, Edge, Firefox, atau Safari.');
      return;
    }
    if (watch !== null) navigator.geolocation.clearWatch(watch);
    watch = navigator.geolocation.watchPosition(found, failed, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
  };
  button.addEventListener('click', ask);
  document.addEventListener('DOMContentLoaded', () => lockPage(gate.isConnected), { once: true });
  // Izin yang dicabut saat halaman terbuka langsung mengunci lagi.
  navigator.permissions?.query({ name: 'geolocation' }).then(status => {
    status.onchange = () => { if (status.state !== 'granted') ask(); };
  }).catch(() => {});
  ask();
})();
