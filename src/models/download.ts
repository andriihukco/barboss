import { loading } from '../loading';

/** The models file (1.7 MB) is the longest wait, so src/main.tsx asks for it before the game's own code has arrived, and reads it piece by piece: the loading bar shows the real download. */
async function fetchPack(url: string): Promise<ArrayBuffer> {
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error('models');
  loading.step('models');
  const total = Number(res.headers.get('content-length')) || 1.67e6, reader = res.body.getReader(), parts: BlobPart[] = [];
  for (let got = 0; ;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; loading.part('models', got / total); }
  return new Blob(parts).arrayBuffer();
}
const asked = new Map<string, Promise<ArrayBuffer>>();
/** The file, downloaded once however often it is asked for. A failed download is forgotten, so the next call tries again. */
export function packFile(url = '/models.pack'): Promise<ArrayBuffer> {
  let file = asked.get(url);
  if (!file) { asked.set(url, (file = fetchPack(url))); file.catch(() => asked.delete(url)); }
  return file;
}
