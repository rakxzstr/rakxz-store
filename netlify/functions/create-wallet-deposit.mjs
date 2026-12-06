
import { db, json } from "./_shared.mjs";
import { randomUUID } from "node:crypto";

function getBearerToken(event) {
  const header =
    event.headers?.authorization ||
    event.headers?.Authorization ||
    "";

  return header.replace(/^Bearer\s+/i, "").trim();
}

function parseBody(event) {
  try {
    return JSON.parse(event.body || "{}");
  } catch {
    return null;
  }
}

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, {
      error: "Metode tidak diizinkan."
    });
  }

  try {
    const apiKey = process.env.DIPAYKU_API_KEY;

    if (!apiKey) {
      return json(500, {
        error: "Konfigurasi Dipayuk belum lengkap."
      });
    }

    const token = getBearerToken(event);

    if (!token) {
      return json(401, {
        error: "Silakan login terlebih dahulu."
      });
    }

    const body = parseBody(event);

    if (!body) {
      return json(400, {
        error: "Format data tidak valid."
      });
    }

    const amount = Number(body.amount);

    if (
      !Number.isSafeInteger(amount) ||
      amount < 1000 ||
      amount > 10000000
    ) {
      return json(400, {
        error: "Nominal deposit minimal Rp1.000 dan maksimal Rp10.000.000."
      });
    }

    const supabase = db();

    const {
      data: authData,
      error: authError
    } = await supabase.auth.getUser(token);

    if (authError || !authData?.user) {
      return json(401, {
        error: "Sesi login tidak valid."
      });
    }

    const userId = authData.user.id;

    const depositId =
      "RKZD-" +
      randomUUID()
        .replace(/-/g, "")
        .slice(0, 20)
        .toUpperCase();

    const baseUrl =
      process.env.DIPAYKU_CALLBACK_URL ||
      (process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : "");

    if (!baseUrl) {
      return json(500, {
        error: "URL website belum dikonfigurasi."
      });
    }

    let callback;

    try {
      callback = new URL(
        "/api/dipayku-webhook",
        baseUrl
      );
    } catch {
      return json(500, {
        error: "URL callback pembayaran tidak valid."
      });
    }

    if (callback.protocol !== "https:") {
      return json(500, {
        error: "Callback pembayaran wajib menggunakan HTTPS."
      });
    }

    const params = new URLSearchParams({
      apikey: apiKey,
      amount: String(amount),
      ref: depositId,
      note: "RAKXZ STORE - Deposit Wallet",
      qris_type: "qris",
      callback_url: callback.toString()
    });

    const response = await fetch(
      "https://www.dipayuk.com/api/create?" + params,
      {
        method: "GET",
        signal: AbortSignal.timeout(20000)
      }
    );

    const responseText = await response.text();

    let invoice;

    try {
      invoice = JSON.parse(responseText);
    } catch {
      console.error(
        "Respons Dipayuk bukan JSON:",
        response.status
      );

      return json(502, {
        error: "Server pembayaran memberikan respons yang tidak valid. Coba lagi nanti."
      });
    }

    if (!response.ok || !invoice?.id) {
      console.error("Dipayuk deposit invoice:", {
        status: response.status,
        error:
          invoice?.error ||
          invoice?.message ||
          "Invoice gagal dibuat."
      });

      return json(502, {
        error:
          invoice?.error ||
          invoice?.message ||
          "Gagal membuat tagihan deposit."
      });
    }

    const invoiceAmount = Number(invoice.amount);
    const invoiceTotal = Number(invoice.total);

    const validInvoice =
      String(invoice.ref || "") === depositId &&
      Number.isSafeInteger(invoiceAmount) &&
      invoiceAmount === amount &&
      Number.isSafeInteger(invoiceTotal) &&
      invoiceTotal >= amount &&
      typeof invoice.pay_url === "string" &&
      invoice.pay_url.startsWith(
        "https://www.dipayuk.com/pay/"
      ) &&
      typeof invoice.qris_image === "string" &&
      invoice.qris_image.startsWith(
        "https://www.dipayuk.com/qr/"
      );

    if (!validInvoice) {
      console.error(
        "Respons invoice Dipayuk tidak cocok dengan permintaan deposit.",
        {
          hasId: !!invoice.id,
          hasRef: !!invoice.ref,
          amountMatches: invoiceAmount === amount,
          totalValid:
            Number.isSafeInteger(invoiceTotal) &&
            invoiceTotal >= amount
        }
      );

      return json(502, {
        error: "Data tagihan dari Dipayuk tidak cocok. Jangan lakukan pembayaran pada tagihan tersebut."
      });
    }

    const { data: created, error: insertError } =
      await supabase
        .from("wallet_deposits")
        .insert({
          user_id: userId,
          deposit_id: depositId,
          amount,
          payment_total: invoiceTotal,
          payment_invoice_id: String(invoice.id),
          payment_url: invoice.pay_url,
          qris_image: invoice.qris_image,
          status: "pending"
        })
        .select("deposit_id")
        .single();

    if (insertError) {
      console.error("Simpan wallet deposit:", {
        code: insertError.code,
        message: insertError.message,
        details: insertError.details,
        hint: insertError.hint
      });

      return json(500, {
        error:
          "Tagihan berhasil dibuat, tetapi penyimpanan deposit gagal. Hubungi admin dengan ID " +
          depositId +
          "."
      });
    }

    return json(200, {
      ok: true,
      depositId: created.deposit_id,
      amount,
      total: invoiceTotal,
      invoiceId: String(invoice.id),
      payUrl: invoice.pay_url,
      qrisImage: invoice.qris_image,
      expiresAt: invoice.expires_at || null
    });

  } catch (error) {
    console.error("Create wallet deposit:", error);

    return json(500, {
      error:
        error.name === "TimeoutError"
          ? "Server Dipayuk terlalu lama merespons. Coba lagi nanti."
          : "Gagal membuat deposit. Silakan coba lagi."
    });
  }
}
