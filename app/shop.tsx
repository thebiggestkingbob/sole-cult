'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowDown, ArrowLeft, ArrowRight, Minus, Plus, Search, ShoppingBag, UserRound, X } from 'lucide-react';
import { displayName, productImage, products, zar } from '@/data/products';
import EnquiryForm from './enquiry-form';
import type { Delivery } from './store-settings';

type BagItem = { id: string; size: string; quantity: number };
type Panel = 'search' | 'account' | 'bag' | 'checkout' | 'enquiry';

const catalogueOrder = products.map((_, i) => i);
const brands = Array.from(new Set(products.map(product => product.brand))).sort();
const panelTitles = { search: 'Search', account: 'Account', bag: 'Shopping bag', checkout: 'Checkout summary', enquiry: 'Can’t find your pair?' };

export default function Shop({ delivery, acceptsEnquiries, showIllustrations }: { delivery: Delivery | null; acceptsEnquiries: boolean; showIllustrations: boolean }) {
  const [selection, setSelection] = useState({ index: 0, brand: '', direction: 1 });
  const [motionPaused, setMotionPaused] = useState(false);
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
  const { index, brand, direction } = selection;
  const visibleProducts = products.filter(product => !brand || product.brand === brand);
  const current = products[index];
  const currentImage = productImage(current, showIllustrations);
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

  const choose = useCallback((destination: number, direction = 1, filter?: string) => {
    setSelection(previous => {
      const brand = filter ?? previous.brand;
      const available = products.flatMap((product, i) => !brand || product.brand === brand ? [i] : []);
      const index = available.includes(destination) ? destination : available[0] ?? previous.index;
      return { index, brand, direction };
    });
  }, []);

  useEffect(() => {
    setSizeSelection(null);
    setSizeMessage('');
  }, [index]);

  const move = useCallback((turn: number) => {
    const sequence = catalogueOrder.filter(i => !brand || products[i].brand === brand);
    if (sequence.length < 2) return;
    const from = sequence.indexOf(index);
    choose(sequence[(from + turn + sequence.length) % sequence.length], turn);
  }, [brand, choose, index]);

  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (panel || event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
      if (event.target instanceof HTMLElement && event.target !== document.body && !event.target.closest('.ivory-showroom')) return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      move(event.key === 'ArrowRight' ? 1 : -1);
    }
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, [move, panel]);

  const orderMessage = 'Hello SOLE CULT, I am interested in ' + current.name + ' (' + current.color + ')' + (size ? ' in size ' + size : '') + '. Listed price: ' + zar(current.price) + '. Please confirm photos, availability and delivery.';
  const orderBase = 'https://wa.me/' + (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '27671453676') + '?text=';
  const bagLines = bag.map(item => ({ ...item, product: products.find(p => p.id === item.id)! }));
  const bagCount = bag.reduce((count, item) => count + item.quantity, 0);
  const orderableLines = bagLines.filter(line => line.product.media);
  const bagTotal = orderableLines.reduce((total, line) => total + line.product.price * line.quantity, 0);
  const bagMessage = 'Hello SOLE CULT, I would like to enquire about these items: ' + orderableLines
    .map(line => `${line.product.name} (${line.product.color}), EU ${line.size} × ${line.quantity}, ${zar(line.product.price * line.quantity)}`).join(', ') + '. Subtotal: ' + zar(bagTotal) + '. Please confirm availability.';
  const generalEnquiry = orderBase + encodeURIComponent(enquiryModel
    ? `Hello SOLE CULT, I’m interested in the ${enquiryModel} in your campaign. Could you confirm availability and pricing?`
    : 'Hello SOLE CULT, I’m looking for a pair you don’t currently list.');
  function showDetails() {
    details.current?.focus({ preventScroll: true });
    details.current?.scrollIntoView({ block: 'start' });
  }
  function openEnquiry(model = '') {
    setEnquiryModel(model);
    setPanel('enquiry');
  }
  const emptyResults = <div className="empty-results">
    <p>No sneakers found.</p>
    <button type="button" className="whatsapp" onClick={() => { setQuery(''); choose(index, 1, ''); }}>Reset filters</button>
    <button type="button" className="primary" onClick={() => openEnquiry()}>Can’t find your pair?</button>
  </div>;
  const searchResults = products.filter(p => (p.name + ' ' + p.color).toLowerCase().includes(query.trim().toLowerCase()));

  return <main className="site">
    <section className="campaign ivory-showroom" aria-label="SOLE CULT sneaker showroom"
      onTouchStart={event => {
        touchStart.current = { x: event.touches[0].clientX, y: event.touches[0].clientY };
      }}
      onTouchCancel={() => { touchStart.current = null; }}
      onTouchEnd={event => {
        if (!touchStart.current) return;
        const start = touchStart.current;
        touchStart.current = null;
        const touch = event.changedTouches[0];
        const dx = touch.clientX - start.x;
        if (Math.abs(dx) >= 40 && Math.abs(dx) >= 1.35 * Math.abs(touch.clientY - start.y)) {
          lastSwipe.current = Date.now();
          move(dx < 0 ? 1 : -1);
        }
      }}>
      <header className="header">
        <Link className="logo" href="/" aria-label="SOLE CULT home" onClick={() => choose(0, 1, '')}>SOLE CULT</Link>
        <nav aria-label="Main navigation">
          <a href="#collection">Shop</a>
          <Link href="/about">About</Link>
        </nav>
        <div className="utilities">
          <button aria-label="Search" onClick={() => { setQuery(''); setPanel('search'); }}><Search /></button>
          <button aria-label="Account" onClick={() => setPanel('account')}><UserRound /></button>
          <button aria-label={`Bag: ${bagCount} items`} onClick={() => setPanel('bag')}><ShoppingBag />{bagCount > 0 && <span className="count">{bagCount}</span>}</button>
        </div>
      </header>

      <div className="ivory-wordmark" aria-hidden="true">SOLE CULT</div>
      <div className="shoe-stage ivory-stage" data-direction={direction}>
        <button key={current.id} className="shoe-focus shoe-enter"
          aria-label={`View details for ${displayName(current)}`}
          onClick={() => {
            if (Date.now() - lastSwipe.current < 400) return;
            showDetails();
          }}>
          {currentImage ? <img className="shoe-photo ivory-turn" data-paused={motionPaused} src={currentImage} alt={(current.media ? '' : 'Illustration of ') + displayName(current) + ' — ' + current.color} /> :
            <span className="photo-placeholder"><span>Photos coming soon</span></span>}
        </button>
      </div>
      <div className="ivory-controls">
        <div aria-live="polite">
          <h1>{displayName(current)}</h1>
          <p>{current.color}</p>
          <p><strong>{zar(current.price)}</strong></p>
          {currentImage && !current.media && <p className="media-note">Illustrative preview image</p>}
        </div>
        <div className="hero-controls-row"><div className="catalogue-navigation" aria-label="Shoe navigation">
          <button aria-label="Previous shoe" onClick={() => move(-1)} disabled={visibleProducts.length < 2}><ArrowLeft size={20} /></button>
          <span>{String(visibleProducts.findIndex(product => product.id === current.id) + 1).padStart(2, '0')} / {String(visibleProducts.length).padStart(2, '0')}</span>
          <button aria-label="Next shoe" onClick={() => move(1)} disabled={visibleProducts.length < 2}><ArrowRight size={20} /></button>
        </div>
        {currentImage && <button className="ivory-motion" onClick={() => setMotionPaused(paused => !paused)}>{motionPaused ? 'Resume motion' : 'Pause motion'}</button>}
        </div>
      </div>
      <a className="showroom-browse" href="#collection">Browse the collection <ArrowDown size={16} aria-hidden="true" /></a>
    </section>

    <section className="store-collection" id="collection" aria-labelledby="collection-heading">
      <div className="store-collection-top">
        <div>
          <p className="store-kicker">SOLE CULT / Collection</p>
          <h2 id="collection-heading">The Rotation</h2>
          <p className="collection-count" role="status">{visibleProducts.length} {visibleProducts.length === 1 ? 'style' : 'styles'}</p>
        </div>
        <div className="collection-filter">
          <label htmlFor="brand-select">Shop by brand</label>
          <select id="brand-select" value={brand} onChange={event => choose(index, 1, event.target.value)}>
            <option value="">All brands</option>
            {brands.map(option => <option key={option}>{option}</option>)}
          </select>
        </div>
      </div>
      {visibleProducts.length ? <div className="collection-editorial">
        <ol className="collection-index" aria-label="Choose a shoe">
          {visibleProducts.map((product, position) => <li key={product.id}>
            <button type="button" className="collection-index-row" aria-pressed={current.id === product.id}
              onClick={() => {
                const destination = products.indexOf(product);
                choose(destination, destination < index ? -1 : 1);
              }}>
              <span className="collection-index-number">{String(position + 1).padStart(2, '0')}</span>
              <span className="collection-index-copy"><strong>{displayName(product)}</strong><span>{product.color}</span></span>
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          </li>)}
        </ol>
        <div className="collection-feature" aria-live="polite">
          <div className="collection-feature-art">
            {currentImage ? <img key={current.id} src={currentImage} alt={(current.media ? '' : 'Illustration of ') + displayName(current) + ' — ' + current.color} loading="lazy" /> :
              <span>Photo coming soon</span>}
          </div>
          <div className="collection-feature-caption">
            <div>
              <p className="store-kicker">Selected pair</p>
              <h3>{displayName(current)}</h3>
              <p className="collection-feature-price">{zar(current.price)} <span>· {current.color}</span></p>
              {currentImage && !current.media && <p className="collection-feature-note">Illustration for review. Enquire for actual photos.</p>}
            </div>
            <button type="button" className="collection-feature-link" onClick={showDetails}>View pair <ArrowRight size={17} aria-hidden="true" /></button>
          </div>
        </div>
      </div> : emptyResults}
      <div className="collection-enquiry">
        <div><h3>Can’t find your pair?</h3><p>Send a photo or a product link.</p></div>
        <button type="button" className="collection-enquiry-button" onClick={() => openEnquiry()}>Enquire about a pair <ArrowRight size={16} aria-hidden="true" /></button>
      </div>
    </section>

    <section className="product-section ivory-product" id="details" ref={details} tabIndex={-1} aria-label="Product details">
      <figure className="ivory-product-photo">
        {currentImage ? <img src={currentImage} alt={(current.media ? '' : 'Illustration of ') + displayName(current) + ' — ' + current.color} /> :
          <span className="photo-placeholder"><span>Photos coming soon</span></span>}
        {currentImage && !current.media && <figcaption>Illustrative preview image</figcaption>}
      </figure>
      <div className="ivory-product-details">
      <div className="product-copy">
        <p className="store-kicker">{current.brand}</p>
        <h2>{displayName(current)}</h2>
        <p>{current.color}</p>
        <p className="store-detail-price"><strong>{zar(current.price)}</strong></p>
        {!current.media && <p className="media-note">Enquire for actual photos and availability.</p>}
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
        <a className="whatsapp" href={orderBase + encodeURIComponent(orderMessage)} target="_blank" rel="noreferrer">{current.media ? 'Order on WhatsApp' : 'Enquire on WhatsApp'}</a>
        <details className="store-delivery"><summary>{deliveryText}</summary><p>{deliveryNote}</p></details>
      </div>
      </div>
    </section>

    <footer className="site-footer store-footer">
      <span>SOLE CULT</span>
      <nav aria-label="Footer navigation"><a href="#collection">Shop</a><Link href="/drops">Drops</Link><Link href="/about">About</Link></nav>
    </footer>

    <dialog className="commerce-panel" ref={dialog} aria-labelledby="panel-title" onClose={() => setPanel(null)}>
      <div className="panel-header">
        <h2 id="panel-title">{panel ? panelTitles[panel] : ''}</h2>
        <button aria-label="Close" onClick={() => setPanel(null)}><X /></button>
      </div>
      {panel === 'search' && <>
        <input aria-label="Search sneakers" autoFocus value={query} placeholder="Search sneakers" onChange={event => setQuery(event.target.value)} />
        <ul className="search-results">{searchResults.map(product => <li key={product.id}><button onClick={() => { choose(products.indexOf(product), 1, brand === product.brand ? brand : ''); setPanel(null); }}>{product.name}<small>{product.color}</small></button></li>)}</ul>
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
        <a className="primary" href={orderBase + encodeURIComponent(bagMessage + (delivery && eligible ? ' My address is in the eligible delivery area (' + delivery.area + '). Delivery: R0. Total: ' + zar(bagTotal) + '.' : ' Please check delivery eligibility.'))} target="_blank" rel="noreferrer">Continue on WhatsApp</a>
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
