const photo = /^[0-9a-f-]{36}\.(jpeg|png|webp|heic|heif|avif)$/;
// Camera illustration used to verify the original upload flow.
const testImage = "00000000-0000-4000-8000-000000000001.webp";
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
  const bucket = env.WEDDING_PHOTOS;
  if (!bucket) return empty(503);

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
    const page = await bucket.list({ limit: 1000, include: ["customMetadata"], cursor: cursor || undefined });
    return Response.json({
      photos: page.objects.filter(item => item.key !== testImage && photo.test(item.key))
        .map(({ key, uploaded, size, customMetadata }) => ({
          key, uploaded, size, uploader: customMetadata?.uploader || ""
        })),
      cursor: page.truncated ? page.cursor : null,
    }, { headers });
  } catch {
    return empty(503);
  }
}
