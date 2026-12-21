function toHex(bytes: ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function verifyPaystackSignature(
  body: Uint8Array,
  signature: string,
  secret: string,
): Promise<boolean> {
  if (!/^[a-f0-9]{128}$/i.test(signature)) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-512" },
    false,
    ["sign"],
  );
  const bodyBuffer = new ArrayBuffer(body.byteLength);
  new Uint8Array(bodyBuffer).set(body);
  const expected = toHex(await crypto.subtle.sign("HMAC", key, bodyBuffer));
  let mismatch = 0;
  const normalizedSignature = signature.toLowerCase();
  for (let i = 0; i < expected.length; i += 1) {
    mismatch |= expected.charCodeAt(i) ^ normalizedSignature.charCodeAt(i);
  }
  return mismatch === 0;
}
