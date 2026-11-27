'use client';

import { useState, type FormEvent } from 'react';

export default function EnquiryForm({ orderBase, model }: { orderBase: string; model: string }) {
  const [channel, setChannel] = useState('email');
  const [status, setStatus] = useState<'idle' | 'sending' | 'error' | 'success'>('idle');
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === 'sending') return;
    const data = new FormData(event.currentTarget);
    setStatus('sending');
    try {
      const response = await fetch('/api/enquiries', { method: 'POST', body: data });
      const result = await response.json();
      if (!response.ok || result.received !== true) throw new Error(result.error || 'We couldn’t send your request. Please try again.');
      setStatus('success');
    } catch (failure) {
      setError(failure instanceof Error && failure.message !== 'Failed to fetch' ? failure.message : 'We couldn’t send your request. Please try again.');
      setStatus('error');
    }
  }

  if (status === 'success') return <p role="status">Thanks. We’ve received your request and will get back to you about availability and pricing.</p>;

  return <form className="enquiry-form" onSubmit={submit}>
    <p>Share a photo or product link so we can identify the pair.</p>
    <label>Sneaker photo <input name="photo" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,image/avif,.heic,.heif" /></label>
    <small>JPEG, PNG, WebP, HEIC, HEIF or AVIF, up to 3 MB.</small>
    <label>Product link <input name="link" type="url" inputMode="url" maxLength={1000} /></label>
    <label>Model or colourway (optional) <input name="model" defaultValue={model} maxLength={120} /></label>
    <div className="enquiry-size">
      <label>Size system <select name="system" defaultValue="EU"><option>EU</option><option>UK</option><option>US Men</option><option>US Women</option><option>US Kids</option></select></label>
      <label>Shoe size <input name="size" required maxLength={12} placeholder="42" /></label>
    </div>
    <label>Name <input name="name" autoComplete="name" required maxLength={100} /></label>
    <label>Preferred reply method <select name="channel" value={channel} onChange={event => setChannel(event.target.value)}><option value="email">Email</option><option value="whatsapp">WhatsApp</option></select></label>
    <label key={channel}>{channel === 'email' ? 'Email address' : 'WhatsApp number (include country code)'}
      <input name="contact" required type={channel === 'email' ? 'email' : 'tel'} autoComplete={channel === 'email' ? 'email' : 'tel'} maxLength={254} />
    </label>
    <label>Notes (optional) <textarea name="notes" maxLength={600} rows={3} /></label>
    {status === 'error' && <p role="alert">{error}</p>}
    <button className="primary" disabled={status === 'sending'}>{status === 'sending' ? 'Sending…' : status === 'error' ? 'Retry enquiry' : 'Send enquiry'}</button>
    {status === 'error' && <a href={orderBase + encodeURIComponent('Hello SOLE CULT, I’m looking for a pair of sneakers.')}>Contact us on WhatsApp</a>}
  </form>;
}
