import * as adminDeviceList from "../netlify/functions/admin-device-list.mjs";
import * as adminDeviceApprove from "../netlify/functions/admin-device-approve.mjs";
import * as adminDeviceRequestStatus from "../netlify/functions/admin-device-request-status.mjs";
import * as adminDeviceLogin from "../netlify/functions/admin-device-login.mjs";
import * as adminDeviceRevoke from "../netlify/functions/admin-device-revoke.mjs";
import * as buyerDashboard from "../netlify/functions/buyer-dashboard.mjs";
import * as buyerLogin from "../netlify/functions/buyer-login.mjs";
import * as buyerLoginActivity from "../netlify/functions/buyer-login-activity.mjs";
import * as buyerProfile from "../netlify/functions/buyer-profile.mjs";
import * as buyerRegister from "../netlify/functions/buyer-register.mjs";
import * as chatAdminList from "../netlify/functions/chat-admin-list.mjs";
import * as chatFile from "../netlify/functions/chat-file.mjs";
import * as chatMessages from "../netlify/functions/chat-messages.mjs";
import * as chatStart from "../netlify/functions/chat-start.mjs";
import * as chatUpload from "../netlify/functions/chat-upload.mjs";
import * as createOrder from "../netlify/functions/create-order.mjs";
import * as createGameTopupOrder from "../netlify/functions/create-game-topup-order.mjs";
import * as createSyamInvoice from "../netlify/functions/create-syam-invoice.mjs";
import * as createVorcelightWalletOrder from "../netlify/functions/create-vorcelight-wallet-order.mjs";
import * as createWalletDeposit from "../netlify/functions/create-wallet-deposit.mjs";
import * as createWhatsappServiceOrder from "../netlify/functions/create-whatsapp-service-order.mjs";
import * as deleteNokosStock from "../netlify/functions/delete-nokos-stock.mjs";
import * as dipaykuWebhook from "../netlify/functions/dipayku-webhook.mjs";
import * as getNokosStock from "../netlify/functions/get-nokos-stock.mjs";
import * as listOrders from "../netlify/functions/list-orders.mjs";
import * as orderHistory from "../netlify/functions/order-history.mjs";
import * as orderResult from "../netlify/functions/order-result.mjs";
import * as searchBuyerOrders from "../netlify/functions/search-buyer-orders.mjs";
import * as storeStatus from "../netlify/functions/store-status.mjs";
import * as updateNokosStock from "../netlify/functions/update-nokos-stock.mjs";
import * as updateOrder from "../netlify/functions/update-order.mjs";
import * as updateWhatsappServiceOrder from "../netlify/functions/update-whatsapp-service-order.mjs";
import * as updateStoreStatus from "../netlify/functions/update-store-status.mjs";
import * as walletDepositHistory from "../netlify/functions/wallet-deposit-history.mjs";
import * as cancelWalletDeposit from "../netlify/functions/cancel-wallet-deposit.mjs";
import * as walletDepositStatus from "../netlify/functions/wallet-deposit-status.mjs";
import * as adminBuyerList from "../netlify/functions/admin-buyer-list.mjs";
import * as adminBuyerLoginActivity from "../netlify/functions/admin-buyer-login-activity.mjs";
import * as adminDeleteBuyer from "../netlify/functions/admin-delete-buyer.mjs";
import * as adminWalletAdjust from "../netlify/functions/admin-wallet-adjust.mjs";
import * as tiktokDownload from "../netlify/functions/tiktok-download.mjs";
import * as mediaTools from "../netlify/functions/media-tools.mjs";

import * as passwordResetStart from "../netlify/functions/password-reset-start.mjs";
import * as passwordResetVerify from "../netlify/functions/password-reset-verify.mjs";

const functions = {
  "admin-buyer-list": adminBuyerList.handler,
  "admin-buyer-login-activity": adminBuyerLoginActivity.handler,
  "admin-delete-buyer": adminDeleteBuyer.handler,
  "admin-wallet-adjust": adminWalletAdjust.handler,
  "tiktok-download": tiktokDownload.handler,
  "media-tools": mediaTools.handler,
  "admin-device-list": adminDeviceList.handler,
  "admin-device-approve": adminDeviceApprove.handler,
  "admin-device-request-status": adminDeviceRequestStatus.handler,
  "admin-device-login": adminDeviceLogin.handler,
  "admin-device-revoke": adminDeviceRevoke.handler,

  "buyer-dashboard": buyerDashboard.handler,
  "buyer-login": buyerLogin.handler,
  "buyer-login-activity": buyerLoginActivity.handler,
  "buyer-profile": buyerProfile.handler,
  "buyer-register": buyerRegister.handler,

  "chat-admin-list": chatAdminList.handler,
  "chat-file": chatFile.handler,
  "chat-messages": chatMessages.handler,
  "chat-start": chatStart.handler,
  "chat-upload": chatUpload.handler,

  "create-order": createOrder.handler,
  "create-game-topup-order": createGameTopupOrder.handler,
  "create-syam-invoice": createSyamInvoice.handler,
  "create-vorcelight-wallet-order": createVorcelightWalletOrder.handler,
  "create-wallet-deposit": createWalletDeposit.handler,
  "create-whatsapp-service-order": createWhatsappServiceOrder.handler,

  "delete-nokos-stock": deleteNokosStock.handler,
  "dipayku-webhook": dipaykuWebhook.handler,
  "get-nokos-stock": getNokosStock.handler,

  "list-orders": listOrders.handler,
  "order-history": orderHistory.handler,
  "order-result": orderResult.handler,
  "search-buyer-orders": searchBuyerOrders.handler,

  "store-status": storeStatus.handler,
  "update-nokos-stock": updateNokosStock.handler,
  "update-order": updateOrder.handler,
  "update-whatsapp-service-order": updateWhatsappServiceOrder.handler,
  "update-store-status": updateStoreStatus.handler,

  "wallet-deposit-history": walletDepositHistory.handler,
  "cancel-wallet-deposit": cancelWalletDeposit.handler,
  "wallet-deposit-status": walletDepositStatus.handler,

  "password-reset-start": passwordResetStart.handler,
  "password-reset-verify": passwordResetVerify.handler
};

async function readRawBody(req) {
  const chunks = [];

  for await (const chunk of req) {
    chunks.push(
      Buffer.isBuffer(chunk)
        ? chunk
        : Buffer.from(chunk)
    );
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

    const selectedFunction = functions[functionName];

    if (!selectedFunction) {
      return res.status(404).json({
        error: "API tidak ditemukan."
      });
    }

    const headers = { ...req.headers };

    if (!headers["x-nf-client-connection-ip"]) {
      const forwarded = headers["x-forwarded-for"];

      if (typeof forwarded === "string") {
        headers["x-nf-client-connection-ip"] =
          forwarded.split(",")[0].trim();
      }
    }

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
