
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

    // VALIDASI ID ORDER BARU
    if (
      typeof orderId !== "string" ||
      !/^RKZ-[A-F0-9]{32}$/.test(orderId)
    ) {
      return json(400, {
        error: "Format ID Order tidak valid."
      });
    }

    // VALIDASI PRODUK
    if (product !== "SYAM") {
      return json(400, {
        error: "Produk tidak valid."
      });
    }

    // VALIDASI LISENSI DAN HARGA
    const fixedPrices = {
      "Member 1 Hari": 3000,
      "Member 7 Hari": 15000,
      "Member 30 Hari": 25000,
      "FULL UP (PERMANENT)": 40000
    };

    let validPrice = fixedPrices[license];

    if (
      typeof license === "string" &&
      /^Member Custom [1-5] Hari$/.test(license)
    ) {
      const days = Number(license.match(/[1-5]/)[0]);
      validPrice = days * 3000;
    }

    if (
      validPrice === undefined ||
      !Number.isInteger(price) ||
      price !== validPrice
    ) {
      return json(400, {
        error: "Lisensi atau harga tidak valid."
      });
    }

    // VALIDASI USERNAME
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

    // VALIDASI PASSWORD REQUEST
    if (
      typeof password !== "string" ||
      !/^\S{4,120}$/.test(password)
    ) {
      return json(400, {
        error: "Password minimal 4 karakter dan tidak boleh mengandung spasi."
      });
    }

    // VALIDASI BUKTI PEMBAYARAN
    if (
      typeof proofBase64 !== "string" ||
      !proofBase64 ||
      !["image/jpeg", "image/png", "image/webp"].includes(proofType)
    ) {
      return json(400, {
        error: "Bukti pembayaran tidak valid."
      });
    }

    const buffer = Buffer.from(proofBase64, "base64");

    if (
      !buffer.length ||
      buffer.length > 4 * 1024 * 1024
    ) {
      return json(400, {
        error: "Bukti pembayaran maksimal 4 MB."
      });
    }

    // MEMBUAT KODE AKSES INTERNAL
    const accessCode = randomBytes(32).toString("hex");

    const accessHash = createHash("sha256")
      .update(accessCode)
      .digest("hex");

    const ext = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp"
    }[proofType];

    // UPLOAD BUKTI KE SUPABASE STORAGE
    supabase = db();
    proofPath = `${orderId}.${ext}`;

    const upload = await supabase.storage
      .from("payment-proofs")
      .upload(proofPath, buffer, {
        contentType: proofType,
        upsert: false
      });

    if (upload.error) {
      throw upload.error;
    }

    // SIMPAN PESANAN KE DATABASE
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

    if (error) {
      throw error;
    }

    return json(200, {
      ok: true,
      id: created.id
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
