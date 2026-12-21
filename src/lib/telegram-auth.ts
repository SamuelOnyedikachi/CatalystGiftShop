// Validates Telegram Mini App initData per https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
// Uses Web Crypto so it runs on the edge runtime. Server-side use only (needs the bot token).

export type TelegramUser = {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  language_code?: string;
};

const enc = new TextEncoder();

async function hmac(key: Uint8Array, data: string) {
  const k = await crypto.subtle.importKey("raw", new Uint8Array(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(data)));
}

const toHex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

export async function signInitData(fields: Record<string, string>, botToken: string) {
  const check = Object.keys(fields).sort().map((k) => `${k}=${fields[k]}`).join("\n");
  const secret = await hmac(enc.encode("WebAppData"), botToken);
  return toHex(await hmac(secret, check));
}

export async function verifyInitData(
  initData: string,
  botToken: string,
  maxAgeSeconds = 24 * 60 * 60,
  now = Math.floor(Date.now() / 1000),
): Promise<{ ok: true; user: TelegramUser } | { ok: false; reason: string }> {
  if (!initData || initData.length > 4096) return { ok: false, reason: "missing" };
  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash) return { ok: false, reason: "no_hash" };
  const fields: Record<string, string> = {};
  params.forEach((v, k) => { if (k !== "hash") fields[k] = v; });
  const expected = await signInitData(fields, botToken);
  if (!safeEqual(expected, hash.toLowerCase())) return { ok: false, reason: "bad_signature" };
  const authDate = Number(fields["auth_date"]);
  if (!Number.isFinite(authDate) || now - authDate > maxAgeSeconds) return { ok: false, reason: "expired" };
  try {
    const user = JSON.parse(fields["user"] ?? "") as TelegramUser;
    if (typeof user.id !== "number") return { ok: false, reason: "no_user" };
    return { ok: true, user };
  } catch {
    return { ok: false, reason: "no_user" };
  }
}
