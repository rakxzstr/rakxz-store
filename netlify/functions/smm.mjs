// Suntik Sosmed via Ditznesia. Harga = harga provider + Rp1.000 per pesanan.
import { json } from "./_shared.mjs";
import { ditz, list, createHandler, placeOrder, MARKUP, UUID } from "./_ditznesia.mjs";

// Layanan custom (komentar dsb.) butuh parameter yang tidak ada di dokumentasi.
const services = async (platform, type) =>
  list(await ditz("/smm-services", { platform, type }))
    .filter(s => !s.is_custom && Number(s.per_1000) > 0);

const priceOf = (service, quantity) => Math.ceil(Number(service.per_1000) * quantity / 1000) + MARKUP;

export const handler = createHandler("smm", {
  async get(q) {
    if (q.action === "platforms") {
      return json(200, { platforms: list(await ditz("/smm-platforms")) });
    }
    if (q.action === "services" && q.platform && q.type) {
      return json(200, { markup: MARKUP, services: (await services(q.platform, q.type)).map(s => ({
        id: s.id, name: String(s.name), per1000: Number(s.per_1000), min: Number(s.min), max: Number(s.max), refill: !!s.refill
      })) });
    }
    return json(400, { error: "Aksi tidak dikenal." });
  },
  async post(body, { sb, userId }) {
    const id = String(body.id || "");
    const target = String(body.target || "").trim();
    const quantity = Number(body.quantity);
    if (!UUID.test(id) || target.length < 3 || target.length > 300) return json(400, { error: "Link atau username tidak valid." });
    const service = (await services(String(body.platform || ""), String(body.type || "")))
      .find(s => String(s.id) === String(body.serviceId));
    if (!service) return json(400, { error: "Layanan tidak tersedia. Muat ulang halaman." });
    if (!Number.isSafeInteger(quantity) || quantity < Number(service.min) || quantity > Number(service.max)) {
      return json(400, { error: `Jumlah harus ${service.min} sampai ${service.max}.` });
    }
    // Harga selalu dihitung ulang di server, tidak percaya angka dari browser.
    const price = priceOf(service, quantity);
    if (price !== Number(body.price)) return json(409, { error: "Harga berubah. Pilih ulang layanannya." });
    return placeOrder(sb, { id, userId, kind: "smm", name: String(service.name), target, quantity, price },
      "/smm-order", { service_id: service.id, target, quantity });
  }
});
