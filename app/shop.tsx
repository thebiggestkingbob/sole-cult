'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Minus, Plus, Search, ShoppingBag, UserRound, X } from 'lucide-react';
import { displayName, products, zar } from '@/data/products';
import HeroScene from './hero-scene';
import EnquiryForm from './enquiry-form';
import CampaignOpening, { featuredPair } from './campaign-opening';
import type { Delivery } from './store-settings';

type BagItem = { id: string; size: string; quantity: number };
type Panel = 'search' | 'account' | 'bag' | 'checkout' | 'enquiry';

const brands = Array.from(new Set(products.map(product => product.brand))).sort();
const panelTitles = { search: 'Search', account: 'Account', bag: 'Shopping bag', checkout: 'Checkout summary', enquiry: 'Can’t find your pair?' };

export default function Shop({ delivery, acceptsEnquiries }: { delivery: Delivery | null; acceptsEnquiries: boolean }) {
  const [selection, setSelection] = useState({ index: 0, brand: '', outgoing: null as number | null, pulse: 0, direction: 1 });
  const [opening, setOpening] = useState(true);
  const [enquiryModel, setEnquiryModel] = useState('');
  const [eligible, setEligible] = useState(false);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const lastSwipe = useRef(0);
  const [sizeSelection, setSizeSelection] = useState<{ id: string; value: string } | null>(null);
  const [sizeMessage, setSizeMessage] = useState('');
  const [panel, setPanel] = useState<Panel | null>(null);
  const [query, setQuery] = useState('');
  const [bag, setBag] = useState<BagItem[]>([]);
  const [bagLoaded, setBagLoaded] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const details = useRef<HTMLElement>(null);
  const { index, brand, outgoing, pulse, direction } = selection;
  const visibleProducts = products.filter(product => !brand || product.brand === brand);
  const current = products[index];
  const size = sizeSelection?.id === current.id ? sizeSelection.value : '';
  const deliveryText = delivery ? 'Free delivery · ' + delivery.area : 'Free delivery in eligible areas';
  const deliverySummary = delivery ? (eligible ? 'Free' : 'Free in ' + delivery.area) : 'Eligibility confirmed before payment';
  const deliveryNote = delivery?.limits ?? 'The store will confirm the delivery area and any limits before payment.';

  useEffect(() => {
    try {
      const saved: BagItem[] = JSON.parse(localStorage.getItem('sole-cult-bag') || '[]');
      if (Array.isArray(saved)) {
        setBag(saved.filter(item => products.some(p => p.id === item?.id && p.sizes.includes(item.size)))
          .map(item => ({ ...item, quantity: Number.isSafeInteger(item.quantity) && item.quantity > 0 ? item.quantity : 1 })));
      }
    } catch {}
    setBagLoaded(true);
  }, []);

  useEffect(() => {
    if (!bagLoaded) return;
    try { localStorage.setItem('sole-cult-bag', JSON.stringify(bag)); } catch {}
  }, [bag, bagLoaded]);

  useEffect(() => {
    if (panel && !dialog.current?.open) dialog.current?.showModal();
    if (!panel && dialog.current?.open) dialog.current.close();
  }, [panel]);

  useEffect(() => {
    if (outgoing === null) return;
    const cleanup = window.setTimeout(() => setSelection(current => ({ ...current, outgoing: null })), 1070);
    return () => window.clearTimeout(cleanup);
  }, [outgoing, pulse]);

  const choose = useCallback((destination: number, turn = 1, relative = false, filter?: string) => {
    setOpening(false);
    setSelection(previous => {
      const nextBrand = filter ?? previous.brand;
      const available = products.flatMap((product, i) => !nextBrand || product.brand === nextBrand ? [i] : []);
      const active = available.indexOf(previous.index);
      const next = relative && available.length
        ? available[(active + destination + available.length) % available.length]
        : available.includes(destination) ? destination : available[0] ?? previous.index;
      if (previous.index === next) return { ...previous, brand: nextBrand };
      return { index: next, brand: nextBrand, outgoing: previous.index, pulse: previous.pulse + 1, direction: turn };
    });
  }, []);

  useEffect(() => {
    setSizeSelection(null);
    setSizeMessage('');
  }, [index]);

  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (panel || event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
      if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable]')) return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      const turn = event.key === 'ArrowRight' ? 1 : -1;
      event.preventDefault();
      choose(turn, turn, true);
    }
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, [choose, panel]);

  const orderMessage = 'Hello SOLE CULT, I am interested in ' + current.name + ' (' + current.color + ')' + (size ? ' in size ' + size : '') + '. Please confirm photos, availability and delivery.';
  const orderBase = 'https://wa.me/' + (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '27671453676') + '?text=';
  const bagLines = bag.map(item => ({ ...item, product: products.find(p => p.id === item.id)! }));
  const bagCount = bag.reduce((count, item) => count + item.quantity, 0);
  const orderableLines = bagLines.filter(line => line.product.media);
  const bagTotal = orderableLines.reduce((total, line) => total + line.product.price * line.quantity, 0);
  const bagMessage = 'Hello SOLE CULT, I would like to enquire about these items: ' + orderableLines
    .map(line => `${line.product.name} (${line.product.color}), EU ${line.size} × ${line.quantity}`).join(', ') + '. Please confirm availability.';
  const generalEnquiry = orderBase + encodeURIComponent(enquiryModel
    ? `Hello SOLE CULT, I’m interested in the ${enquiryModel} in your campaign. Could you confirm availability and pricing?`
    : 'Hello SOLE CULT, I’m looking for a pair you don’t currently list.');
  function openEnquiry(model = '') {
    setEnquiryModel(model);
    setPanel('enquiry');
  }
  const emptyResults = <div className="empty-results">
    <p>No sneakers found.</p>
    <button type="button" className="whatsapp" onClick={() => { setQuery(''); choose(index, 1, false, ''); }}>Reset filters</button>
    <button type="button" className="primary" onClick={() => openEnquiry()}>Can’t find your pair?</button>
  </div>;
  const searchResults = products.filter(p => (p.name + ' ' + p.color).toLowerCase().includes(query.trim().toLowerCase()));

  return <main className="site">
    <section className={`campaign${opening ? ' campaign-opening' : ''}`} aria-label="SOLE CULT sneaker showroom"
      onTouchStart={event => {
        if (opening) touchStart.current = { x: event.touches[0].clientX, y: event.touches[0].clientY };
      }}
      onTouchCancel={() => { touchStart.current = null; }}
      onTouchEnd={event => {
        if (!opening || !touchStart.current) return;
        const start = touchStart.current;
        touchStart.current = null;
        const touch = event.changedTouches[0];
        const dx = touch.clientX - start.x;
        if (Math.abs(dx) >= 40 && Math.abs(dx) >= 1.35 * Math.abs(touch.clientY - start.y)) choose(dx < 0 ? 3 : 0, dx < 0 ? 1 : -1, false, '');
      }}>
      <header className="header">
        <Link className="logo" href="/" aria-label="SOLE CULT home" onClick={() => setOpening(true)}>SOLE CULT</Link>
        <nav aria-label="Main navigation">
          <Link href="/" aria-current="page" onClick={() => setOpening(true)}>Shop</Link>
          <Link href="/about">About</Link>
        </nav>
        <div className="utilities">
          <button aria-label="Search" onClick={() => { setQuery(''); setPanel('search'); }}><Search /></button>
          <button aria-label="Account" onClick={() => setPanel('account')}><UserRound /></button>
          <button aria-label={`Bag: ${bagCount} items`} onClick={() => setPanel('bag')}><ShoppingBag />{bagCount > 0 && <span className="count">{bagCount}</span>}</button>
        </div>
      </header>

      {opening ? <CampaignOpening onEnquire={() => openEnquiry(featuredPair)} onSelect={destination => choose(destination, 1, false, '')} /> : <>
      <HeroScene pulse={pulse} />
      <div className="shoe-stage" data-direction={direction} data-moving={outgoing !== null}>
        {current.media && <div className="ground-shadow" />}
        {outgoing !== null && products[outgoing].media && <img key={`out-${pulse}`} className="shoe-photo shoe-exit" src={products[outgoing].media.src} alt="" aria-hidden="true" />}
        <button key={`in-${pulse}`} className={`shoe-focus${pulse ? ' shoe-enter' : ''}`}
          aria-label={`View details for ${displayName(current)}`}
          onTouchStart={event => { const touch = event.touches[0]; touchStart.current = { x: touch.clientX, y: touch.clientY }; }}
          onTouchCancel={() => { touchStart.current = null; }}
          onTouchEnd={event => {
            const start = touchStart.current;
            touchStart.current = null;
            if (!start || visibleProducts.length < 2) return;
            const touch = event.changedTouches[0];
            const horizontal = touch.clientX - start.x;
            if (Math.abs(horizontal) < 40 || Math.abs(horizontal) < 1.35 * Math.abs(touch.clientY - start.y)) return;
            lastSwipe.current = Date.now();
            const direction = horizontal < 0 ? 1 : -1;
            choose(direction, direction, true);
          }}
          onClick={() => {
            if (Date.now() - lastSwipe.current < 400) return;
            details.current?.focus({ preventScroll: true });
            details.current?.scrollIntoView({ block: 'start' });
          }}>
          {current.media ? <img className="shoe-photo shoe-hover" src={current.media.src} alt={displayName(current) + ' — ' + current.color} fetchPriority={pulse ? 'auto' : 'high'} /> :
            <span className="photo-placeholder shoe-hover"><span>Photos coming soon</span></span>}
        </button>
      </div>

      <div className="campaign-controls">
        <div className="active-shoe" aria-live="polite">
          <h1>{displayName(current)}</h1>
          <p>{current.color}</p>
          <p><strong>{zar(current.price)}</strong><span aria-hidden="true"> · </span>{deliveryText}</p>
        </div>
        <div className="hero-pagination" aria-label="Shoe navigation">
          <button aria-label="Previous shoe" disabled={visibleProducts.length < 2} onClick={() => choose(-1, -1, true)}><ArrowLeft size={20} /></button>
          <span>{visibleProducts.indexOf(current) + 1} / {visibleProducts.length}</span>
          <button aria-label="Next shoe" disabled={visibleProducts.length < 2} onClick={() => choose(1, 1, true)}><ArrowRight size={20} /></button>
        </div>
      </div>
      </>}
    </section>

    <section className="brand-bar" aria-label="Shop by brand">
      <label>Shop by brand
        <select value={brand} onChange={event => choose(index, 1, false, event.target.value)}>
          <option value="">All brands</option>
          {brands.map(option => <option key={option}>{option}</option>)}
        </select>
      </label>
      <button type="button" className="whatsapp" onClick={() => openEnquiry()}>Can’t find your pair?</button>
    </section>

    {!opening && <section className="product-section" id="details" ref={details} tabIndex={-1} aria-label="Product details">
      <div className="product-copy">
        <h2>{displayName(current)}</h2>
        <p>{current.color}</p>
        <p className="media-note">{deliveryNote}</p>
        {!current.media && <p>Photos coming soon. Enquire about this pair for photos and availability.</p>}
      </div>
      <div className="product-order">
        <fieldset>
          <legend>Select EU size</legend>
          <div className="sizes">{current.sizes.map(option => <button key={option} aria-pressed={size === option} onClick={() => { setSizeSelection({ id: current.id, value: option }); setSizeMessage(''); }}>{option}</button>)}</div>
        </fieldset>
        {sizeMessage && <p role="status">{sizeMessage}</p>}
        {current.media && <button className="primary" onClick={() => {
          if (!size) { setSizeMessage('Select a size first.'); return; }
          setBag(items => {
            const existing = items.find(item => item.id === current.id && item.size === size);
            return existing
              ? items.map(item => item === existing ? { ...item, quantity: item.quantity + 1 } : item)
              : [...items, { id: current.id, size, quantity: 1 }];
          });
          setPanel('bag');
        }}>Add to bag</button>}
        <a className="whatsapp" href={orderBase + encodeURIComponent(orderMessage)} target="_blank" rel="noreferrer">{current.media ? 'Order on WhatsApp' : 'Enquire about this pair on WhatsApp'}</a>
      </div>
    </section>}

    <section className="collection" aria-label="Sneaker catalogue">
      {visibleProducts.map(product => {
        const i = products.indexOf(product);
        return <button key={product.id} aria-pressed={i === index} onClick={() => {
          choose(i, i < index ? -1 : 1);
          document.querySelector('.campaign')?.scrollIntoView({ block: 'start' });
        }}>
          {product.media ? <img src={product.media.src} alt="" loading="lazy" /> : <span className="thumbnail-placeholder">Photos coming soon</span>}
          <span>{displayName(product)}</span>
        </button>;
      })}
      {!visibleProducts.length && emptyResults}
    </section>

    <footer className="site-footer"><Link href="/drops">Drops</Link></footer>

    <dialog className="commerce-panel" ref={dialog} aria-labelledby="panel-title" onClose={() => setPanel(null)}>
      <div className="panel-header">
        <h2 id="panel-title">{panel ? panelTitles[panel] : ''}</h2>
        <button aria-label="Close" onClick={() => setPanel(null)}><X /></button>
      </div>
      {panel === 'search' && <>
        <input aria-label="Search sneakers" autoFocus value={query} placeholder="Search sneakers" onChange={event => setQuery(event.target.value)} />
        <ul className="search-results">{searchResults.map(product => <li key={product.id}><button onClick={() => { choose(products.indexOf(product), 1, false, brand === product.brand ? brand : ''); setPanel(null); }}>{product.name}<small>{product.color}</small></button></li>)}</ul>
        {!searchResults.length && emptyResults}
      </>}
      {panel === 'enquiry' && (acceptsEnquiries ? <EnquiryForm orderBase={orderBase} model={enquiryModel} /> : <>
        {enquiryModel && <p><strong>{enquiryModel}</strong></p>}
        <p>{enquiryModel ? 'Ask us to confirm availability, sizing and pricing on WhatsApp.' : 'Online enquiries are temporarily unavailable. Send a photo or link, your shoe size and sizing system, and your name on WhatsApp.'}</p>
        <a className="primary" href={generalEnquiry} target="_blank" rel="noreferrer">Enquire on WhatsApp</a>
      </>)}
      {panel === 'checkout' && <>
        <p>Subtotal <strong>{zar(bagTotal)}</strong></p>
        <p>Delivery · {deliverySummary}</p>
        <p>{deliveryNote}</p>
        {delivery && <label><input type="checkbox" checked={eligible} onChange={event => setEligible(event.target.checked)} /> My delivery address is eligible under the limits above.</label>}
        {delivery && eligible && <p>Total <strong>{zar(bagTotal)}</strong></p>}
        <p>Confirm availability and delivery with SOLE CULT before payment.</p>
        <a className="primary" href={orderBase + encodeURIComponent(bagMessage + (delivery && eligible ? ' My address is in the eligible delivery area.' : ' Please check delivery eligibility.'))} target="_blank" rel="noreferrer">Continue on WhatsApp</a>
      </>}
      {panel === 'account' && <p>Customer accounts will be available when Shopify is connected.</p>}
      {panel === 'bag' && (bagLines.length ? <>
        <ul className="bag-items">{bagLines.map((line, i) => <li key={line.id + ':' + line.size}>
          <div>
            <span>{line.product.name} · EU {line.size}</span>
            {!line.product.media && <p>Photos coming soon · Enquiry only</p>}
            {line.product.media && <div className="bag-quantity">
              <button aria-label={`Decrease quantity for ${line.product.name}, size ${line.size}`} onClick={() => setBag(items => items.map((item, position) =>
                position === i ? { ...item, quantity: item.quantity - 1 } : item).filter(item => item.quantity > 0))}><Minus size={16} /></button>
              {line.quantity}
              <button aria-label={`Increase quantity for ${line.product.name}, size ${line.size}`} onClick={() => setBag(items => items.map((item, position) =>
                position === i ? { ...item, quantity: item.quantity + 1 } : item))}><Plus size={16} /></button>
            </div>}
          </div>
          <button onClick={() => setBag(items => items.filter((_, position) => position !== i))}>Remove</button>
        </li>)}</ul>
        {orderableLines.length > 0 && <>
          <p>Subtotal <strong>{zar(bagTotal)}</strong></p>
          <p>Delivery · {delivery ? 'Free' : deliverySummary}</p>
          <p>{delivery ? delivery.area + ' · ' : ''}{deliveryNote}</p>
          <button className="primary" onClick={() => { setEligible(false); setPanel('checkout'); }}>Review checkout summary</button>
        </>}
        {orderableLines.length < bagLines.length && <a className="whatsapp" href={orderBase + encodeURIComponent(
          'Hello SOLE CULT, please send photos and check availability for ' + bagLines.filter(line => !line.product.media)
            .map(line => `${displayName(line.product)} (${line.product.color}), EU ${line.size}`).join(', ')
        )} target="_blank" rel="noreferrer">Enquire about these pairs</a>}
      </> : <p>Your bag is empty.</p>)}
    </dialog>
  </main>;
}
