import cleanup from "../../netlify/functions/cleanup-buyer-accounts.mjs";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).send("Method tidak diizinkan.");
  }

  const secret = process.env.CRON_SECRET;
  const authorization = req.headers.authorization || "";

  if (!secret || authorization !== `Bearer ${secret}`) {
    return res.status(401).send("Unauthorized");
  }

  try {
    const result = await cleanup();

    return res
      .status(result.status)
      .send(await result.text());

  } catch (error) {
    console.error("VERCEL BUYER CLEANUP ERROR:", error);
    return res.status(500).send("Cleanup akun buyer gagal.");
  }
}
