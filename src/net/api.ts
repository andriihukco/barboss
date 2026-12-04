/** The only place that talks to the game server over HTTP. Who you are travels in an HttpOnly cookie. */
export class ApiError extends Error { constructor(readonly code: string) { super(code); } }

export async function post<T>(path: string, body: object | Blob = {}): Promise<T> {
  const r = await fetch(`/api/${path}`, { method: 'POST', body: body instanceof Blob ? body : JSON.stringify(body) }).catch(() => { throw new ApiError('offline'); });
  const data = await r.json().catch(() => { throw new ApiError('offline'); }) as T & { error?: string };
  if (!r.ok) throw new ApiError(data.error ?? 'offline');
  return data;
}
export const rpc = <T>(fn: string, args: object = {}): Promise<T> => post<T>(`rpc/${fn}`, args);
export const picture = (id: string | null | undefined): string | null => (id ? `/api/ads/${id}.jpg` : null);
