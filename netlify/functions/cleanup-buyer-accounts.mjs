import { db } from "./_shared.mjs";
import { deleteBuyerAccount } from "./_buyer-deletion.mjs";

const MAX_CANDIDATES_PER_RUN = 100;

export async function runBuyerAccountCleanup() {
  const supabase = db();
  const cutoff = new Date(
    Date.now() - 30 * 24 * 60 * 60 * 1000
  ).toISOString();

  const { data: profiles, error } = await supabase
    .from("buyer_profiles")
    .select("user_id, username, last_active_at")
    .lte("last_active_at", cutoff)
    .order("last_active_at", { ascending: true })
    .limit(MAX_CANDIDATES_PER_RUN);

  if (error) throw error;

  const results = {
    checked: (profiles || []).length,
    deleted: 0,
    skipped: 0,
    failed: 0,
    details: []
  };

  for (const profile of profiles || []) {
    try {
      const result = await deleteBuyerAccount(profile.user_id, true);

      if (result.success) {
        results.deleted += 1;
      } else if (result.skipped || result.blocked) {
        results.skipped += 1;
      } else {
        results.failed += 1;
      }

      results.details.push({
        username: profile.username || "",
        success: Boolean(result.success),
        message: result.message
      });
    } catch (error) {
      results.failed += 1;
      console.error("AUTO BUYER CLEANUP ERROR:", profile.user_id, error);
      results.details.push({
        username: profile.username || "",
        success: false,
        message: "Terjadi kesalahan saat menghapus akun."
      });
    }
  }

  console.log("AUTO BUYER CLEANUP RESULT:", results);
  return results;
}

export default async function handler() {
  try {
    const result = await runBuyerAccountCleanup();
    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  } catch (error) {
    console.error("BUYER ACCOUNT CLEANUP FAILED:", error);
    return new Response("Pembersihan akun buyer gagal.", {
      status: 500
    });
  }
}
