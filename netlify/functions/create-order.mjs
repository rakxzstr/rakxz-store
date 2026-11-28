
import { randomBytes, createHash, randomUUID } from "node:crypto";
import { db, json } from "./_shared.mjs";

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, { error: "Method tidak diizinkan." });
  }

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
    const supabase = db();

    const accessCode = randomBytes(32).toString("hex");

    const accessHash = createHash("sha256")
      .update(accessCode)
      .digest("hex");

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

    if (insertError) throw insertError;

    const invoiceResponse = await fetch(
      "https://api.naysyam.com/v1/invoices",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "Idempotency-Key": randomUUID()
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
        .eq("id", created.id);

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
      .eq("id", created.id);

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
