
import * as redeem from "../netlify/functions/redeem.mjs";
import * as adminRedeem from "../netlify/functions/admin-redeem.mjs";
import * as otp from "../netlify/functions/otp.mjs";
import * as ppob from "../netlify/functions/ppob.mjs";
import * as smm from "../netlify/functions/smm.mjs";
import * as ipLokasi from "../netlify/functions/ip-lokasi.mjs";
import * as appVersion from "../netlify/functions/app-version.mjs";
import * as adminDeviceList from "../netlify/functions/admin-device-list.mjs";
import * as adminDeviceLogin from "../netlify/functions/admin-device-login.mjs";
import * as adminDeviceLoginApproval from "../netlify/functions/admin-device-login-approval.mjs";
import * as adminDeviceLoginStatus from "../netlify/functions/admin-device-login-status.mjs";
import * as adminDeviceLoginVerify from "../netlify/functions/admin-device-login-verify.mjs";
import * as adminBuyerList from "../netlify/functions/admin-buyer-list.mjs";
import * as adminUserCount from "../netlify/functions/admin-user-count.mjs";
import * as adminBuyerDetail from "../netlify/functions/admin-buyer-detail.mjs";
import * as adminWalletAdjust from "../netlify/functions/admin-wallet-adjust.mjs";
import * as adminDeleteBuyer from "../netlify/functions/admin-delete-buyer.mjs";
import * as adminDeleteOrder from "../netlify/functions/admin-delete-order.mjs";
import * as adminNokosRecords from "../netlify/functions/admin-nokos-records.mjs";
import * as buyerNokosRecords from "../netlify/functions/buyer-nokos-records.mjs";
import * as adminDeviceRevoke from "../netlify/functions/admin-device-revoke.mjs";
import * as buyerDashboard from "../netlify/functions/buyer-dashboard.mjs";
import * as buyerLogin from "../netlify/functions/buyer-login.mjs";
import * as buyerLoginActivity from "../netlify/functions/buyer-login-activity.mjs";
import * as buyerProfile from "../netlify/functions/buyer-profile.mjs";
import * as buyerRegister from "../netlify/functions/buyer-register.mjs";
import * as createOrder from "../netlify/functions/create-order.mjs";
import * as cancelWalletDeposit from "../netlify/functions/cancel-wallet-deposit.mjs";
import * as createWalletDeposit from "../netlify/functions/create-wallet-deposit.mjs";
import * as deleteNokosStock from "../netlify/functions/delete-nokos-stock.mjs";
import * as dipaykuWebhook from "../netlify/functions/dipayku-webhook.mjs";
import * as getNokosStock from "../netlify/functions/get-nokos-stock.mjs";
import * as getGameTopupCatalog from "../netlify/functions/get-game-topup-catalog.mjs";
import * as createGameTopupOrder from "../netlify/functions/create-game-topup-order.mjs";
import * as createWhatsappServiceOrder from "../netlify/functions/create-whatsapp-service-order.mjs";
import * as updateWhatsappServiceOrder from "../netlify/functions/update-whatsapp-service-order.mjs";
import * as listWhatsappServiceOrders from "../netlify/functions/list-whatsapp-service-orders.mjs";
import * as listOrders from "../netlify/functions/list-orders.mjs";
import * as orderHistory from "../netlify/functions/order-history.mjs";
import * as orderResult from "../netlify/functions/order-result.mjs";
import * as searchBuyerOrders from "../netlify/functions/search-buyer-orders.mjs";
import * as storeStatus from "../netlify/functions/store-status.mjs";
import * as updateNokosStock from "../netlify/functions/update-nokos-stock.mjs";
import * as updateOrder from "../netlify/functions/update-order.mjs";
import * as updateStoreStatus from "../netlify/functions/update-store-status.mjs";
import * as walletDepositHistory from "../netlify/functions/wallet-deposit-history.mjs";
import * as walletDepositStatus from "../netlify/functions/wallet-deposit-status.mjs";
import * as passwordRecoveryRequest from "../netlify/functions/password-recovery-request.mjs";
import * as emergencyLockdown from "../netlify/functions/emergency-lockdown.mjs";
import { db } from "../netlify/functions/_shared.mjs";

const functions = {
  "redeem": redeem.handler,
  "admin-redeem": adminRedeem.handler,
  "otp": otp.handler,
  "ppob": ppob.handler,
  "smm": smm.handler,
  "admin-device-list": adminDeviceList.handler,
  "admin-device-login": adminDeviceLogin.handler,
  "admin-device-login-approval": adminDeviceLoginApproval.handler,
  "admin-device-login-status": adminDeviceLoginStatus.handler,
  "admin-device-login-verify": adminDeviceLoginVerify.handler,
  "admin-buyer-list": adminBuyerList.handler,
  "admin-user-count": adminUserCount.handler,
  "admin-buyer-detail": adminBuyerDetail.handler,
  "admin-wallet-adjust": adminWalletAdjust.handler,
  "admin-delete-buyer": adminDeleteBuyer.handler,
  "admin-delete-order": adminDeleteOrder.handler,
  "admin-nokos-records": adminNokosRecords.handler,
  "buyer-nokos-records": buyerNokosRecords.handler,
  "admin-device-revoke": adminDeviceRevoke.handler,
  "buyer-dashboard": buyerDashboard.handler,
  "buyer-login": buyerLogin.handler,
  "buyer-login-activity": buyerLoginActivity.handler,
  "buyer-profile": buyerProfile.handler,
  "buyer-register": buyerRegister.handler,
  "create-order": createOrder.handler,
  "cancel-wallet-deposit": cancelWalletDeposit.handler,
  "create-wallet-deposit": createWalletDeposit.handler,
  "delete-nokos-stock": deleteNokosStock.handler,
  "dipayku-webhook": dipaykuWebhook.handler,
  "get-nokos-stock": getNokosStock.handler,
  "get-game-topup-catalog": getGameTopupCatalog.handler,
  "create-game-topup-order": createGameTopupOrder.handler,
  "create-whatsapp-service-order": createWhatsappServiceOrder.handler,
  "update-whatsapp-service-order": updateWhatsappServiceOrder.handler,
  "list-whatsapp-service-orders": listWhatsappServiceOrders.handler,
  "list-orders": listOrders.handler,
  "order-history": orderHistory.handler,
  "order-result": orderResult.handler,
  "search-buyer-orders": searchBuyerOrders.handler,
  "store-status": storeStatus.handler,
  "update-nokos-stock": updateNokosStock.handler,
  "update-order": updateOrder.handler,
  "update-store-status": updateStoreStatus.handler,
  "wallet-deposit-history": walletDepositHistory.handler,
  "wallet-deposit-status": walletDepositStatus.handler,
  "password-recovery-request": passwordRecoveryRequest.handler,
  "emergency-lockdown": emergencyLockdown.handler,
  "ip-lokasi": ipLokasi.handler,
  "app-version": appVersion.handler
};

async function readRawBody(req) {
  const chunks = [];

  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }

  return Buffer.concat(chunks).toString("utf8");
}

export default async function handler(req, res) {
  try {
    const url = new URL(
      req.url,
      `https://${req.headers.host || "localhost"}`
    );

    const functionName = url.pathname
      .replace(/^\/api\/?/, "")
      .split("/")[0];

    // hasOwn: nama seperti "constructor" bukan endpoint.
    const selectedFunction = Object.hasOwn(functions, functionName)
      ? functions[functionName]
      : null;

    if (!selectedFunction) {
      return res.status(404).json({
        error: "API tidak ditemukan."
      });
    }

    const headers = { ...req.headers };

    // Alamat IP hanya boleh berasal dari Vercel. Header kiriman pengunjung dibuang,
    // supaya batas percobaan login tidak bisa dilewati dengan memalsukan IP.
    delete headers["x-nf-client-connection-ip"];
    delete headers["cf-connecting-ip"];
    const clientIp = String(headers["x-real-ip"] || headers["x-forwarded-for"] || "")
      .split(",")[0].trim();
    if (clientIp) headers["x-nf-client-connection-ip"] = clientIp;

    const event = {
      httpMethod: req.method,
      headers,
      body: await readRawBody(req),
      isBase64Encoded: false,
      path: url.pathname,
      rawUrl: req.url,
      queryStringParameters: Object.fromEntries(
        url.searchParams.entries()
      )
    };

    const lockdownExempt = new Set([
      "emergency-lockdown",
      "dipayku-webhook",
      "store-status",
      "get-nokos-stock",
      "get-game-topup-catalog",
      "ip-lokasi",
      "app-version"
    ]);

    if (!lockdownExempt.has(functionName)) {
      try {
        const { data: lockState, error: lockError } = await db()
          .from("emergency_lockdown")
          .select("is_active, updated_at")
          .eq("id", "global")
          .maybeSingle();

        if (lockError) throw lockError;
        if (lockState?.is_active === true) {
          return res.status(503).json({
            code: "EMERGENCY_LOCKDOWN",
            error: "Website sedang dalam perlindungan dari peretas yang ingin masuk, mohon maaf kami terpaksa mencabut semua akses login anda demi keamanan bersama"
          });
        }

        // Setelah /on, token buyer yang dibuat sebelum waktu pembukaan harus login ulang.
        const authorization = String(headers.authorization || headers.Authorization || "");
        const bearer = authorization.match(/^Bearer\s+([A-Za-z0-9._-]+)$/i)?.[1];
        if (bearer && lockState?.updated_at) {
          try {
            const payloadPart = bearer.split(".")[1];
            const payload = JSON.parse(Buffer.from(payloadPart, "base64url").toString("utf8"));
            const issuedAt = Number(payload.iat) * 1000;
            const unlockedAt = new Date(lockState.updated_at).getTime();
            if (Number.isFinite(issuedAt) && Number.isFinite(unlockedAt) && issuedAt < unlockedAt - 2000) {
              return res.status(401).json({
                code: "SESSION_REVOKED_BY_EMERGENCY_LOCKDOWN",
                error: "Sesi akun telah dicabut demi keamanan. Silakan login kembali."
              });
            }
          } catch {
            return res.status(401).json({ error: "Sesi akun tidak valid. Silakan login kembali." });
          }
        }
      } catch (lockError) {
        console.error("Emergency lockdown check failed:", lockError);
        return res.status(503).json({
          code: "SECURITY_STATUS_UNAVAILABLE",
          error: "Layanan akun sementara tidak tersedia karena status keamanan belum dapat diverifikasi."
        });
      }
    }

    const result = await selectedFunction(event);

    if (!result) {
      return res.status(500).json({
        error: "API tidak memberikan respons."
      });
    }

    if (result.headers) {
      for (const [name, value] of Object.entries(result.headers)) {
        if (value !== undefined && value !== null) {
          res.setHeader(name, value);
        }
      }
    }

    return res
      .status(Number(result.statusCode) || 200)
      .send(result.body ?? "");

  } catch (error) {
    console.error("VERCEL API ERROR:", error);

    if (!res.headersSent) {
      return res.status(500).json({
        error: "Terjadi kesalahan pada server."
      });
    }
  }
}

export const config = {
  api: {
    bodyParser: false
  }
};
