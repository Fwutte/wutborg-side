const maxBytes = 25_000_000;
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const reply = status => new Response(null, { status, headers });

function photoType(bytes) {
  const starts = (...values) => values.every((v, i) => bytes[i] === v);
  const ascii = i => String.fromCharCode(...bytes.subarray(i, i + 4));
  if (bytes.length < 24) return;
  if (starts(255, 216, 255)) return "jpeg";
  if (starts(137, 80, 78, 71, 13, 10, 26, 10) && ascii(12) === "IHDR") return "png";
  if (ascii(0) === "RIFF" && ascii(8) === "WEBP") return "webp";
  if (ascii(4) !== "ftyp") return;
  if (["heic", "heix", "hevc", "hevx"].includes(ascii(8))) return "heic";
  if (["mif1", "msf1"].includes(ascii(8))) return "heif";
  if (["avif", "avis"].includes(ascii(8))) return "avif";
}

export async function onRequest({ request, env }) {
  if (!["POST", "OPTIONS"].includes(request.method)) return reply(405);
  const { WEDDING_PHOTOS: bucket, WEDDING_KEY: key } = env;
  if (!bucket || !key || key.length < 16) return reply(503);
  if (request.method === "OPTIONS") return reply(204);
  if (request.headers.get("Origin") !== new URL(request.url).origin ||
      request.headers.get("Authorization") !== "Bearer " + key) return reply(403);

  const id = request.headers.get("X-Upload-Id");
  if (!/^[a-f0-9-]{36}$/.test(id)) return reply(400);
  let uploader;
  try {
    uploader = decodeURIComponent(request.headers.get("X-Photo-Name") || "")
      .normalize("NFC").trim().replace(/\s+/g, " ");
  } catch {
    return reply(422);
  }
  if (!uploader || uploader.length > 60 || /[\p{Cc}\p{Bidi_Control}]/u.test(uploader)) return reply(422);
  const size = Number(request.headers.get("Content-Length"));
  if (!Number.isSafeInteger(size) || size <= 0 || !request.body) return reply(411);
  if (size > maxBytes) return reply(413);
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.length !== size) return reply(400);
  const type = photoType(bytes);
  if (!type) return reply(415);
  try {
    // Retries reuse their ID. A failed precondition means the first write succeeded.
    await bucket.put(id + "." + type, bytes, {
      onlyIf: { etagDoesNotMatch: "*" },
      customMetadata: { uploader },
      httpMetadata: { contentType: "image/" + type, contentDisposition: "attachment" }
    });
    return reply(204);
  } catch {
    return reply(503);
  }
}
