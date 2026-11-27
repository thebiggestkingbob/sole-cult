import { fileTypeFromBuffer } from 'file-type';
import { enquiryEndpoint } from '../../store-settings';

export const runtime = 'nodejs';
const photoLimit = 3 * 1024 * 1024;
const requestLimit = photoLimit + 16384;
const supported = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'image/avif']);

function error(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}

export async function POST(request: Request) {
  if (request.headers.get('sec-fetch-site') === 'cross-site') return error('Please submit the form from the Shop.', 403);
  const endpoint = enquiryEndpoint();
  if (!endpoint) return error('Online enquiries are temporarily unavailable. Please contact us on WhatsApp.', 503);
  const length = Number(request.headers.get('content-length'));
  if (length > requestLimit) return error('Choose a photo under 3 MB.', 413);
  if (!request.headers.get('content-type')?.startsWith('multipart/form-data')) return error('Invalid enquiry form.');
  let form: FormData;
  let size = 0;
  const body = request.body?.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      size += chunk.byteLength;
      if (size > requestLimit) controller.error(new Error('Enquiry too large'));
      else controller.enqueue(chunk);
    },
  }));
  try {
    form = await new Response(body, { headers: { 'content-type': request.headers.get('content-type')! } }).formData();
  } catch {
    if (size > requestLimit) return error('Choose a photo under 3 MB.', 413);
    return error('We couldn’t read the form. Please try again.');
  }
  const fields = { name: 100, contact: 254, channel: 10, system: 10, size: 12, model: 120, notes: 600, link: 1000 } as const;
  const payload = new FormData();
  for (const [key, max] of Object.entries(fields)) {
    const raw = form.get(key);
    if (raw !== null && (typeof raw !== 'string' || raw.trim().length > max)) return error('Please check the length of your form entries.');
    if (typeof raw === 'string') payload.set(key, raw.trim());
  }

  const system = payload.get('system');
  const channel = payload.get('channel');
  const contact = String(payload.get('contact') ?? '');
  if (!payload.get('name') || !payload.get('size') || !['EU', 'UK', 'US Men', 'US Women', 'US Kids'].includes(String(system))) return error('Enter your name, shoe size and sizing system.');
  const email = channel === 'email' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact);
  const whatsapp = channel === 'whatsapp' && /^\+[1-9]\d{6,14}$/.test(contact.replace(/[\s()-]/g, ''));
  if (!email && !whatsapp) return error('Enter a valid email or a WhatsApp number with its country code.');

  const link = payload.get('link');
  if (link) {
    try {
      const url = new URL(String(link));
      if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return error('Enter a valid HTTP or HTTPS product link.');
      payload.set('link', url.href);
    } catch { return error('Enter a valid HTTP or HTTPS product link.'); }
  }
  const photo = form.get('photo');
  if (photo instanceof File && photo.size) {
    if (photo.size > photoLimit) return error('Choose a photo under 3 MB.', 413);
    const bytes = await photo.arrayBuffer();
    const type = await fileTypeFromBuffer(bytes).catch(() => undefined);
    if (!type || !supported.has(type.mime)) return error('Choose a supported sneaker photo.');
    payload.set('photo', new Blob([bytes], { type: type.mime }), 'sneaker.' + type.ext);
  } else if (!link) {
    return error('Add a sneaker photo or product link.');
  }
  try {
    const response = await fetch(endpoint.url, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + endpoint.token },
      body: payload,
      signal: AbortSignal.timeout(10000),
      redirect: 'error',
    });
    if (response.ok && (await response.json()).received === true) return Response.json({ received: true }, { status: 201 });
  } catch {}
  return error('We couldn’t send your request. Your entries are still here. Please try again.', 502);
}
