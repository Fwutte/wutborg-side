const photo = /^[0-9a-f-]{36}\.(jpeg|png|webp|heic|heif|avif)$/;
const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Content-Security-Policy": "default-src 'none'; sandbox",
  "X-Robots-Tag": "noindex, nofollow",
};
const empty = status => new Response(null, { status, headers });

export async function onRequest({ request, env }) {
  if (request.method !== "GET") return empty(405);
  const { WEDDING_PHOTOS: bucket, WEDDING_ADMIN: token } = env;
  if (!bucket || !token || token.length < 24 || token === env.WEDDING_KEY) return empty(503);
  const link = request.headers.get("X-Album-Link");
  const session = request.headers.get("Cookie")?.match(/(?:^|; *)__Secure-wedding_album=([a-zA-Z0-9_-]+)(?:;|$)/);
  const supplied = link || session?.[1] || "";
  const expected = token;
  if (supplied.length !== expected.length) return empty(401);
  let difference = 0;
  for (let i = 0; i < expected.length; i++) difference |= supplied.charCodeAt(i) ^ expected.charCodeAt(i);
  if (difference) return empty(401);

  const params = new URL(request.url).searchParams;
  try {
    if (params.has("file")) {
      const key = params.get("file");
      const match = photo.exec(key);
      if (!match) return empty(404);
      const object = await bucket.get(key);
      if (!object) return empty(404);
      return new Response(object.body, {
        headers: {
          ...headers,
          "Content-Type": "image/" + match[1],
          "Content-Disposition": 'attachment; filename="' + key + '"',
          "Content-Length": String(object.size),
        }
      });
    }
    const cursor = params.get("cursor");
    if (cursor && cursor.length > 4096) return empty(400);
    const page = await bucket.list({ limit: 1000, cursor: cursor || undefined });
    const listHeaders = new Headers(headers);
    if (link) {
      listHeaders.set("Set-Cookie", "__Secure-wedding_album=" + token +
        "; Path=/bryllup/album; Max-Age=2592000; Secure; HttpOnly; SameSite=Strict");
    }
    return Response.json({
      photos: page.objects.filter(item => photo.test(item.key))
        .map(({ key, uploaded, size }) => ({ key, uploaded, size })),
      cursor: page.truncated ? page.cursor : null,
    }, { headers: listHeaders });
  } catch {
    return empty(503);
  }
}
