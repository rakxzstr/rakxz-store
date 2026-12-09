import { db } from "./_shared.mjs";

const ACTIVE_ORDER_STATUSES = new Set([
  "Menunggu Pembayaran",
  "Menunggu",
  "Diproses",
  "Akun Sedang Dibuat",
  "Menunggu Stok"
]);

function isPendingPayment(value) {
  const status = String(value || "").toLowerCase();
  return status === "pending" || status === "menunggu pembayaran";
}

async function collectLiveChatFiles(supabase, userId) {
  const { data: chats, error: chatError } = await supabase
    .from("live_chats")
    .select("id")
    .eq("buyer_id", userId);

  if (chatError) throw chatError;

  const chatIds = (chats || []).map(chat => chat.id);
  if (!chatIds.length) return [];

  const paths = [];
  const pageSize = 500;
  let offset = 0;

  while (true) {
    const { data: messages, error } = await supabase
      .from("live_chat_messages")
      .select("file_path")
      .in("chat_id", chatIds)
      .not("file_path", "is", null)
      .order("id", { ascending: true })
      .range(offset, offset + pageSize - 1);

    if (error) throw error;

    const rows = messages || [];
    for (const row of rows) {
      if (row.file_path) paths.push(row.file_path);
    }

    if (rows.length < pageSize) break;
    offset += pageSize;
  }

  return paths;
}

async function removeStorageFiles(supabase, bucket, paths) {
  const uniquePaths = [...new Set((paths || []).filter(Boolean))];

  for (let i = 0; i < uniquePaths.length; i += 100) {
    const { error } = await supabase.storage
      .from(bucket)
      .remove(uniquePaths.slice(i, i + 100));

    if (error) throw error;
  }
}

async function collectPaymentProofFiles(supabase, userId) {
  const { data: orders, error } = await supabase
    .from("orders")
    .select("proof_path")
    .eq("buyer_id", userId)
    .not("proof_path", "is", null);

  if (error) throw error;

  return (orders || [])
    .map(order => order.proof_path)
    .filter(Boolean);
}

async function checkDeletionBlockers(supabase, userId) {
  const [ordersResult, depositsResult, whatsappResult] = await Promise.all([
    supabase
      .from("orders")
      .select("status, payment_status")
      .eq("buyer_id", userId),
    supabase
      .from("wallet_deposits")
      .select("status")
      .eq("user_id", userId),
    supabase
      .from("whatsapp_service_orders")
      .select("status")
      .eq("buyer_id", userId)
  ]);

  if (ordersResult.error) throw ordersResult.error;
  if (depositsResult.error) throw depositsResult.error;
  if (whatsappResult.error) throw whatsappResult.error;

  const activeOrder = (ordersResult.data || []).some(order =>
    ACTIVE_ORDER_STATUSES.has(String(order.status || "")) ||
    isPendingPayment(order.payment_status)
  );

  if (activeOrder) {
    return "Buyer masih memiliki pesanan atau pembayaran yang belum selesai.";
  }

  const pendingDeposit = (depositsResult.data || []).some(deposit =>
    String(deposit.status || "").toLowerCase() === "pending"
  );

  if (pendingDeposit) {
    return "Buyer masih memiliki transaksi deposit pending.";
  }

  const activeWhatsapp = (whatsappResult.data || []).some(order =>
    ["pending", "processing"].includes(
      String(order.status || "").toLowerCase()
    )
  );

  if (activeWhatsapp) {
    return "Buyer masih memiliki layanan WhatsApp yang berjalan.";
  }

  return null;
}

export async function deleteBuyerAccount(userId, autoMode = false) {
  const supabase = db();

  const { data: profile, error: profileError } = await supabase
    .from("buyer_profiles")
    .select("user_id, username, last_active_at")
    .eq("user_id", userId)
    .maybeSingle();

  if (profileError) throw profileError;

  if (!profile) {
    return {
      success: false,
      message: "Profil buyer tidak ditemukan."
    };
  }

  if (autoMode) {
    const lastActive = new Date(profile.last_active_at).getTime();

    if (!Number.isFinite(lastActive) ||
        lastActive > Date.now() - 30 * 24 * 60 * 60 * 1000) {
      return {
        success: false,
        skipped: true,
        message: "Buyer belum tidak aktif selama 30 hari."
      };
    }

    const { data: wallet, error: walletError } = await supabase
      .from("buyer_wallets")
      .select("balance")
      .eq("user_id", userId)
      .maybeSingle();

    if (walletError) throw walletError;

    if (Number(wallet?.balance || 0) > 100) {
      return {
        success: false,
        skipped: true,
        message: "Saldo buyer lebih dari Rp100."
      };
    }
  }

  const blocker = await checkDeletionBlockers(supabase, userId);
  if (blocker) {
    return {
      success: false,
      blocked: true,
      message: blocker
    };
  }

  // Simpan semua lokasi file sebelum baris database dihapus.
  const [chatFilePaths, paymentProofPaths] = await Promise.all([
    collectLiveChatFiles(supabase, userId),
    collectPaymentProofFiles(supabase, userId)
  ]);

  // Hapus lampiran Live Chat dan bukti pembayaran dari Storage.
  // Jika penghapusan file gagal, hentikan proses agar tidak ada data yatim.
  await removeStorageFiles(supabase, "live-chat-files", chatFilePaths);
  await removeStorageFiles(supabase, "payment-proofs", paymentProofPaths);

  // Hapus akun Auth terlebih dahulu. Jika RPC database gagal,
  // profil masih ada sehingga proses bisa dicoba ulang oleh admin/cron.
  const { error: authError } = await supabase.auth.admin.deleteUser(userId);

  if (authError) {
    const message = String(authError.message || "").toLowerCase();
    const alreadyMissing =
      authError.status === 404 ||
      authError.code === "user_not_found" ||
      message.includes("user not found");

    if (!alreadyMissing) {
      console.error("Buyer Auth deletion failed:", userId, authError);
      return {
        success: false,
        partial: false,
        message: "Akun login Supabase Auth belum berhasil dihapus. Data buyer belum dihapus."
      };
    }
  }

  // Fungsi SQL mengunci profil dan mengulangi semua pemeriksaan penting.
  const { data: deletion, error: deletionError } = await supabase.rpc(
    "delete_buyer_account_data",
    {
      p_user_id: userId,
      p_require_auto_eligibility: autoMode
    }
  );

  if (deletionError) throw deletionError;

  if (!deletion?.success) {
    return {
      success: false,
      blocked: true,
      partial: true,
      message: deletion?.message || "Akun Auth sudah dihapus, tetapi penghapusan data database ditolak. Minta admin mencoba kembali."
    };
  }

  return {
    success: true,
    username: profile.username || "",
    message: "Akun buyer dan data terkait berhasil dihapus permanen."
  };
}
