import { createHash, createHmac, timingSafeEqual } from "node:crypto";

const MAX_SIGNATURE_AGE_SECONDS = 5 * 60;

/**
 * Seven.io podpise webhook z racunskim signing key-em:
 * HMAC-SHA256(timestamp \n nonce \n metoda \n ciljni URL \n MD5(telo)), izpis v hex.
 *
 * Ker mora URL tocno ustrezati registriranemu, preverimo vse mozne oblike:
 * rocno nastavljeno, sestavljeno iz NEXT_PUBLIC_SITE_URL in tisto, ki jo vidi
 * Next.js. Za proxyjem se te tri lahko razlikujejo.
 */
function targetUrls(request: Request, path: string, configuredUrl?: string) {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;

  return [
    configuredUrl,
    siteUrl ? new URL(path, siteUrl).toString() : undefined,
    request.url,
  ].filter((url): url is string => Boolean(url));
}

export function isValidSevenSignature(options: {
  rawBody: string;
  request: Request;
  secret: string;
  path: string;
  configuredUrl?: string;
}) {
  const { rawBody, request, secret, path, configuredUrl } = options;
  const signature = request.headers.get("x-signature");
  const timestamp = request.headers.get("x-timestamp");
  const nonce = request.headers.get("x-nonce");

  if (!signature || !timestamp || !nonce) return false;

  const age = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (!Number.isFinite(age) || age > MAX_SIGNATURE_AGE_SECONDS) return false;

  const bodyHash = createHash("md5").update(rawBody).digest("hex");

  let received: Buffer;
  try {
    received = Buffer.from(signature, "hex");
  } catch {
    return false;
  }

  return targetUrls(request, path, configuredUrl).some((url) => {
    const stringToSign = [timestamp, nonce, "POST", url, bodyHash].join("\n");
    const expected = createHmac("sha256", secret).update(stringToSign).digest();

    return expected.length === received.length && timingSafeEqual(expected, received);
  });
}
