import { json } from "./_shared.mjs";

const SOURCE = "https://github.com/rakxzstr/rakxz-store/releases/download/app-latest/app-version.json";

// Versi aplikasi yang sudah terbit. Dipakai website untuk memberi tahu aplikasi lama.
export async function handler() {
  try {
    const response = await fetch(SOURCE, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) return json(200, { build: 0 });
    return json(200, await response.json());
  } catch {
    return json(200, { build: 0 });
  }
}
