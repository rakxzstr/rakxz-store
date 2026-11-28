
import { randomBytes, createHash } from "node:crypto";
import { db, json } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, { error: "Method tidak diizinkan." });
  }

  let proofPath = null;
  let supabase = null;

  try {
    const b = JSON.parse(event.body || "{}");

    const {
      orderId,
      product,
      license,
      price,
      username,
      password,
      proofBase64,
      proofType
    } = b;

    // Validasi data dasar
    if (
      typeof orderId !== "string" ||
      !/^RKZ-[A-Z0-9]+-[A-Z0-9]+$/.test(orderId) ||
      product !== "SYAM" ||
      typeof license !== "string" ||
      !license ||
      !Number.isInteger(price) ||
      price < 3000 ||
      price > 40000
    ) {
      return json(400, { error: "Data pesanan tidak valid." });
    }

    // Validasi username
    if (
      typeof username !== "string" ||
      !username.trim() ||
      username.length > 80 ||
      /\s/.test(username)
    ) {
      return json(400, {
        error: "Username wajib diisi dan tidak boleh mengandung spasi."
      });
    }

    // Validasi password
    if (
      typeof password !== "string" ||
      !/^\S{4,120}$/.test(password)
    ) {
      return json(400, {
        error: "Password minimal 4 karakter dan tidak boleh mengandung spasi."
      });
    }

    // Validasi bukti pembayaran
    if (
      typeof proofBase64 !== "string" ||
      !proofBase64 ||
      !["image/jpeg", "image/png", "image/webp"].includes(proofType)
    ) {
      return json(400, { error: "Bukti pembayaran tidak valid." });
    }

    const buffer = Buffer.from(proofBase64, "base64");

    if (!buffer.length || buffer.length > 4 * 1024 * 1024) {
      return json(400, {
        error: "Bukti pembayaran maksimal 4 MB."
      });
    }

    // Membuat kode akses rahasia
    const accessCode = randomBytes(32).toString("hex");

    const accessHash = createHash("sha256")
      .update(accessCode)
      .digest("hex");

    const ext = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp"
    }[proofType];

    supabase = db();
    proofPath = `${orderId}.${ext}`;

    const upload = await supabase.storage
      .from("payment-proofs")
      .upload(proofPath, buffer, {
        contentType: proofType,
        upsert: false
      });

    if (upload.error) throw upload.error;

    const { data: created, error } = await supabase
      .from("orders")
      .insert({
        order_id: orderId,
        product,
        license,
        price,
        username: username.trim(),
        request_password: password,
        proof_path: proofPath,
        access_token_hash: accessHash,
        status: "Menunggu"
      })
      .select("id")
      .single();

    if (error) throw error;

    return json(200, {
      ok: true,
      id: created.id,
      accessCode
    });

  } catch (e) {
    console.error(e);

    if (proofPath && supabase) {
      try {
        await supabase.storage
          .from("payment-proofs")
          .remove([proofPath]);
      } catch {}
    }

    return json(500, {
      error: "Pesanan gagal disimpan. Periksa konfigurasi atau coba lagi."
    });
  }
}
