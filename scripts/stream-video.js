// Expose the film as one seekable video. Only read the parts requested by the player.
export function video(length, partSize, prefix, type) {
  return async ({ request, env }) => {
    if (!['GET', 'HEAD'].includes(request.method)) {
      return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
    }
    const headers = new Headers({
      'Content-Type': type,
      'Cache-Control': 'public, max-age=3600',
      'Accept-Ranges': 'bytes'
    });
    let start = 0;
    let end = length - 1;
    const range = /^bytes=(\d*)-(\d*)$/i.exec(request.headers.get('Range') || '');
    if (range) {
      if (range[1]) {
        start = Number(range[1]);
        if (range[2]) end = Math.min(end, Number(range[2]));
      } else {
        start = Math.max(0, length - Number(range[2]));
      }
      if (start > end) {
        return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + length } });
      }
      headers.set('Content-Range', `bytes ${start}-${end}/${length}`);
    }
    const count = end - start + 1;
    headers.set('Content-Length', String(count));
    const init = { headers, status: range ? 206 : 200 };
    if (request.method === 'HEAD') return new Response(null, init);

    const data = new ReadableStream({
      async pull(controller) {
        const part = Math.floor(start / partSize);
        const url = new URL('/boligenergi/videos/' + prefix + '-' + String(part).padStart(2, '0') + '.bin', request.url);
        const response = await env.ASSETS.fetch(url.href);
        const bytes = new Uint8Array(await response.arrayBuffer());
        if (!response.ok || bytes.length !== Math.min(partSize, length - part * partSize)) {
          throw new Error('Missing video segment ' + part);
        }
        const offset = start % partSize;
        const chunk = bytes.subarray(offset, offset + end - start + 1);
        controller.enqueue(chunk);
        start += chunk.length;
        if (start > end) controller.close();
      }
    });
    const stream = new FixedLengthStream(count);
    data.pipeTo(stream.writable).catch(() => {}); // Seeking cancels the previous request.
    return new Response(stream.readable, init);
  };
}
