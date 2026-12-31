// Top Up Game via Ditznesia. Harga = harga provider + Rp1.000.
import { json } from "./_shared.mjs";
import { ditz, createHandler, placeOrder, MARKUP, UUID } from "./_ditznesia.mjs";

const products = async game =>
  (await ditz("/tp-products", { game })).filter(p => p.game === game && Number(p.price) > 0);

export const handler = createHandler("game", {
  async get(q) {
    if (q.action === "games") return json(200, { games: await ditz("/tp-games") });
    if (q.action === "products" && q.game) {
      return json(200, { products: (await products(q.game)).map(p => ({
        code: p.code, name: p.name, price: Math.ceil(Number(p.price)) + MARKUP,
        needZone: !!p.need_zone, checkName: !!p.check_name
      })) });
    }
    return json(400, { error: "Aksi tidak dikenal." });
  },
  async post(body, { sb, userId }) {
    const game = String(body.game || "");
    const target = String(body.target || "").trim();
    const zone = String(body.zone || "").trim();
    if (target.length < 3 || target.length > 80 || zone.length > 30) return json(400, { error: "ID akun tidak valid." });
    const product = (await products(game)).find(p => String(p.code) === String(body.code));
    if (!product) return json(400, { error: "Nominal tidak tersedia. Muat ulang halaman." });
    if (product.need_zone && !zone) return json(400, { error: "Zone ID wajib diisi." });
    const params = { code: product.code, target, ...(product.need_zone ? { zone } : {}) };

    if (body.action === "check") {
      if (!product.check_name) return json(200, { name: null });
      return json(200, { name: (await ditz("/tp-check", params)).name || null });
    }
    const id = String(body.id || "");
    const price = Math.ceil(Number(product.price)) + MARKUP;
    if (!UUID.test(id)) return json(400, { error: "ID pesanan tidak valid." });
    if (price !== Number(body.price)) return json(409, { error: "Harga berubah. Pilih ulang nominalnya." });
    return placeOrder(sb, {
      id, userId, kind: "game", name: `${game} - ${product.name}`,
      target: product.need_zone ? `${target} (Zone ${zone})` : target, quantity: 1, price
    }, "/tp-order", params);
  }
});
