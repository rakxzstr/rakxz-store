
import { randomBytes, createHash } from "node:crypto";
import { db, json } from "./_shared.mjs";

// Membuat UUID konsisten untuk setiap ID Order.
function stableIdempotencyKey(orderId) {
  const bytes = createHash("sha256")
    .update(`rakxz-order-${orderId}`)
    .digest()
    .subarray(0, 16);

  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex = bytes.toString("hex");

  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20)
  ].join("-");
}

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, {
      error: "Method tidak diizinkan."
    });
  }

  const supabase = db();
  let createdId = null;

  try {
    const b = JSON.parse(event.body || "{}");

    const {
      orderId,
      product,
      license,
      username,
      password
    } = b;

    if (
      typeof orderId !== "string" ||
      !/^RKZ-[A-F0-9]{32}$/.test(orderId)
    ) {
      return json(400, {
        error: "Format ID Order tidak valid."
      });
    }

    if (product !== "SYAM") {
      return json(400, {
        error: "Produk tidak valid."
      });
    }

    const fixedPrices = {
      "Member 1 Hari": 3000,
      "Member 7 Hari": 15000,
      "Member 30 Hari": 25000,
      "FULL UP (PERMANENT)": 40000
    };

    let validPrice = fixedPrices[license];

    const customMatch =
      typeof license === "string"
        ? license.match(/^Member Custom ([1-5]) Hari$/)
        : null;

    if (customMatch) {
      validPrice = Number(customMatch[1]) * 3000;
    }

    if (validPrice === undefined) {
      return json(400, {
        error: "Lisensi tidak valid."
      });
    }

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

    if (
      typeof password !== "string" ||
      !/^\S{4,120}$/.test(password)
    ) {
      return json(400, {
        error: "Password minimal 4 karakter dan tidak boleh mengandung spasi."
      });
    }

    const apiKey = process.env.NAYSYAM_API_KEY;
    const siteUrl = process.env.SITE_URL;

    if (!apiKey) {
      throw new Error("Nayssyam API key belum dikonfigurasi.");
    }

    if (
      !siteUrl ||
      !/^https:\/\/rakxzstore\.netlify\.app\/?$/.test(siteUrl)
    ) {
      throw new Error("SITE_URL belum dikonfigurasi dengan benar.");
    }

    const baseUrl = siteUrl.replace(/\/+$/, "");

    // UUID idempotensi yang tetap untuk ID Order yang sama.
    const idempotencyKey = stableIdempotencyKey(orderId);

    const accessCode = randomBytes(32).toString("hex");

    const accessHash = createHash("sha256")
      .update(accessCode)
      .digest("hex");

    // Cari pesanan yang mungkin sudah pernah dibuat.
    let { data: order, error: findError } = await supabase
      .from("orders")
      .select(`
        id,
        order_id,
        product,
        license,
        price,
        username,
        request_password,
        payment_status,
        payment_invoice_id,
        payment_checkout_url,
        payment_expires_at
      `)
      .eq("order_id", orderId)
      .maybeSingle();

    if (findError) throw findError;

    if (order) {
      if (
        order.product !== product ||
        order.license !== license ||
        Number(order.price) !== validPrice ||
        order.username !== username.trim() ||
        order.request_password !== password
      ) {
        return json(409, {
          error: "ID Order sudah digunakan untuk data pesanan lain."
        });
      }

      if (order.payment_status === "Pembayaran Berhasil") {
        return json(409, {
          error: "Pesanan ini sudah dibayar."
        });
      }

      if (
        ![
          "Menunggu Pembayaran",
          "Gagal Membuat Invoice"
        ].includes(order.payment_status)
      ) {
        return json(409, {
          error: "Status pesanan tidak dapat diproses ulang."
        });
      }

      // Gunakan invoice yang sudah tersimpan.
      if (
        order.payment_invoice_id &&
        order.payment_checkout_url
      ) {
        const { error: tokenError } = await supabase
          .from("orders")
          .update({
            access_token_hash: accessHash
          })
          .eq("id", order.id);

        if (tokenError) throw tokenError;

        return json(200, {
          ok: true,
          orderId,
          accessCode,
          checkoutUrl: order.payment_checkout_url,
          expiresAt: order.payment_expires_at
        });
      }

      const { error: retryError } = await supabase
        .from("orders")
        .update({
          access_token_hash: accessHash,
          payment_status: "Menunggu Pembayaran"
        })
        .eq("id", order.id);

      if (retryError) throw retryError;

      createdId = order.id;

    } else {
      const { data: created, error: insertError } = await supabase
        .from("orders")
        .insert({
          order_id: orderId,
          product,
          license,
          price: validPrice,
          username: username.trim(),
          request_password: password,
          access_token_hash: accessHash,
          status: "Menunggu",
          payment_status: "Menunggu Pembayaran",
          account_status: "Belum Dibuat"
        })
        .select("id")
        .single();

      if (insertError) {
        if (insertError.code !== "23505") {
          throw insertError;
        }

        const { data: existing, error: retryFindError } =
          await supabase
            .from("orders")
            .select(`
              id,
              order_id,
              product,
              license,
              price,
              username,
              request_password,
              payment_status,
              payment_invoice_id,
              payment_checkout_url,
              payment_expires_at
            `)
            .eq("order_id", orderId)
            .maybeSingle();

        if (retryFindError) throw retryFindError;
        if (!existing) throw insertError;

        if (
          existing.product !== product ||
          existing.license !== license ||
          Number(existing.price) !== validPrice ||
          existing.username !== username.trim() ||
          existing.request_password !== password
        ) {
          return json(409, {
            error: "ID Order sudah digunakan untuk data pesanan lain."
          });
        }

        if (existing.payment_status === "Pembayaran Berhasil") {
          return json(409, {
            error: "Pesanan ini sudah dibayar."
          });
        }

        if (
          existing.payment_invoice_id &&
          existing.payment_checkout_url
        ) {
          const { error: tokenError } = await supabase
            .from("orders")
            .update({
              access_token_hash: accessHash
            })
            .eq("id", existing.id);

          if (tokenError) throw tokenError;

          return json(200, {
            ok: true,
            orderId,
            accessCode,
            checkoutUrl: existing.payment_checkout_url,
            expiresAt: existing.payment_expires_at
          });
        }

        const { error: retryUpdateError } = await supabase
          .from("orders")
          .update({
            access_token_hash: accessHash,
            payment_status: "Menunggu Pembayaran"
          })
          .eq("id", existing.id);

        if (retryUpdateError) throw retryUpdateError;

        createdId = existing.id;

      } else {
        createdId = created.id;
      }
    }

    // Buat invoice dengan kunci yang sama untuk ID Order ini.
    const invoiceResponse = await fetch(
      "https://api.naysyam.com/v1/invoices",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey
        },
        body: JSON.stringify({
          external_id: orderId,
          amount: validPrice,
          description: `Pembayaran ${license} - ${orderId}`,
          success_url: `${baseUrl}/`,
          failure_url: `${baseUrl}/`,
          metadata: {
            order_id: orderId
          }
        })
      }
    );

    const invoice = await invoiceResponse.json();

    if (
      !invoiceResponse.ok ||
      typeof invoice.id !== "string" ||
      typeof invoice.checkout_url !== "string"
    ) {
      await supabase
        .from("orders")
        .update({
          payment_status: "Gagal Membuat Invoice"
        })
        .eq("id", createdId);

      console.error("Nayssyam invoice error:", invoice);

      return json(502, {
        error: "Gagal membuat invoice pembayaran. Silakan coba lagi."
      });
    }

    const { error: updateError } = await supabase
      .from("orders")
      .update({
        payment_invoice_id: invoice.id,
        payment_checkout_url: invoice.checkout_url,
        payment_expires_at: invoice.expires_at || null
      })
      .eq("id", createdId);

    if (updateError) throw updateError;

    return json(200, {
      ok: true,
      orderId,
      accessCode,
      checkoutUrl: invoice.checkout_url,
      expiresAt: invoice.expires_at || null
    });

  } catch (error) {
    console.error("Create order error:", error);

    return json(500, {
      error: "Pesanan gagal dibuat. Silakan coba lagi."
    });
  }
}
