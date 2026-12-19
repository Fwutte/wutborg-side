import fs from 'node:fs/promises';
import path from 'node:path';

// Keep the original MP4 for local use. Publish smaller assets so both
// the Pages file limit and the upload proxy's request limit are respected.
export async function publishVideo(source, output) {
  const size = 3 * 1024 * 1024;
  const prefix = path.basename(source) === 'Boligenergi.dk_.mp4' ? 'film' : path.parse(source).name;
  const type = source.endsWith('.webm') ? 'video/webm' : 'video/mp4';
  const bytes = await fs.readFile(source);
  const parts = path.join(output, 'public/boligenergi/videos');
  const route = path.join(output, 'functions/boligenergi/videos');
  await fs.mkdir(parts, { recursive: true });
  await fs.mkdir(route, { recursive: true });
  for (let offset = 0; offset < bytes.length; offset += size) {
    const name = prefix + '-' + String(offset / size).padStart(2, '0') + '.bin';
    await fs.writeFile(path.join(parts, name), bytes.subarray(offset, offset + size));
  }
  await fs.copyFile(new URL('./stream-video.js', import.meta.url), path.join(output, 'stream-video.js'));
  await fs.writeFile(path.join(route, path.basename(source) + '.js'),
    "import { video } from '../../../stream-video.js';\n" +
    `export const onRequest = video(${bytes.length}, ${size}, ${JSON.stringify(prefix)}, ${JSON.stringify(type)});\n`);
}
