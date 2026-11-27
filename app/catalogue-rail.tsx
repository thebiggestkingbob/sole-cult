'use client';

import { useCallback, useEffect, useRef } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { displayName, productImage, zar, type Sneaker } from '@/data/products';

export default function CatalogueRail({ products, selected, onSelect, showIllustrations }: {
  products: Sneaker[];
  selected?: string;
  showIllustrations: boolean;
  onSelect: (id: string) => void;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const interacting = useRef(false);
  const select = useRef(onSelect);
  const trackKey = products.map(product => product.id).join(':');
  const loops = products.length > 1;

  useEffect(() => { select.current = onSelect; }, [onSelect]);

  const offset = useCallback((card: HTMLElement) => {
    const rail = viewport.current!;
    return card.offsetLeft + card.offsetWidth / 2 - rail.clientWidth / 2;
  }, []);

  const nearest = useCallback(() => {
    const rail = viewport.current!;
    return Array.from(rail.querySelectorAll<HTMLElement>('[data-card]')).reduce((best, card) =>
      Math.abs(offset(card) - rail.scrollLeft) < Math.abs(offset(best) - rail.scrollLeft) ? card : best);
  }, [offset]);

  useEffect(() => {
    clearTimeout(timer.current);
    interacting.current = false;
    return () => clearTimeout(timer.current);
  }, [trackKey]);

  useEffect(() => {
    const rail = viewport.current;
    if (!rail) return;
    const align = () => {
      if (interacting.current) return;
      const cards = Array.from(rail.querySelectorAll<HTMLElement>('[data-canonical]'));
      const card = cards.find(el => el.dataset.card === selected) ?? cards[0];
      if (card) rail.scrollTo({ left: offset(card), behavior: 'instant' });
    };
    align();
    const observer = new ResizeObserver(align);
    observer.observe(rail);
    return () => observer.disconnect();
  }, [trackKey, selected, offset]);



  function finish() {
    const rail = viewport.current;
    if (!interacting.current || !rail || !loops) return;
    interacting.current = false;
    const card = nearest();
    const original = Array.from(rail.querySelectorAll<HTMLElement>('[data-canonical]')).find(el => el.dataset.card === card.dataset.card);
    if (original && original !== card) rail.scrollTo({ left: offset(original), behavior: 'instant' });
    if (card.dataset.card !== selected && card.dataset.card) select.current(card.dataset.card);
  }

  function move(direction: number) {
    const rail = viewport.current;
    if (!rail || !loops) return;
    const card = nearest();
    const next = direction > 0 ? card.nextElementSibling : card.previousElementSibling;
    if (!(next instanceof HTMLElement)) { finish(); return; }
    interacting.current = true;
    rail.scrollTo({ left: offset(next), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    clearTimeout(timer.current);
    timer.current = setTimeout(finish, 190);
  }

  return <section className="collection" aria-labelledby="catalogue-heading">
    <div className="catalogue-rail-header">
      <div><h2 id="catalogue-heading">Sneaker catalogue</h2>{showIllustrations && products.some(product => !product.media && productImage(product, true)) && <p className="catalogue-preview-note">Illustrative images for review</p>}</div>
      {loops && <div className="catalogue-rail-buttons">
        <button type="button" aria-label="Previous catalogue shoe" onClick={() => move(-1)}><ArrowLeft size={19} /></button>
        <button type="button" aria-label="Next catalogue shoe" onClick={() => move(1)}><ArrowRight size={19} /></button>
      </div>}
    </div>
    <div className="catalogue-rail" data-loop={loops} ref={viewport}
      onPointerDown={() => { if (loops) interacting.current = true; }}
      onPointerUp={() => {
        if (interacting.current) {
          clearTimeout(timer.current);
          timer.current = setTimeout(finish, 150);
        }
      }}
      onWheel={event => { if (loops && Math.abs(event.deltaX) > Math.abs(event.deltaY)) interacting.current = true; }}
      onScroll={() => {
        if (!interacting.current) return;
        clearTimeout(timer.current);
        timer.current = setTimeout(() => { timer.current = undefined; finish(); }, 150);
      }}
      onKeyDown={event => {
        if (!loops || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
        event.preventDefault();
        move(event.key === 'ArrowRight' ? 1 : -1);
      }}>
      {(loops ? [-2, -1, 0, 1, 2] : [0]).flatMap(copy => products.map(product => {
        const image = productImage(product, showIllustrations);
        return <button
          type="button" key={copy + ':' + product.id} data-card={product.id} data-canonical={copy === 0 ? '' : undefined}
          aria-hidden={copy !== 0 || undefined} tabIndex={copy === 0 ? undefined : -1} aria-pressed={selected === product.id}
          onMouseDown={event => { if (copy !== 0) event.preventDefault(); }}
          onClick={() => {
            clearTimeout(timer.current);
            interacting.current = false;
            const rail = viewport.current;
            const original = Array.from(rail?.querySelectorAll<HTMLElement>('[data-canonical]') ?? []).find(el => el.dataset.card === product.id);
            if (rail && original) rail.scrollTo({ left: offset(original), behavior: 'instant' });
            select.current(product.id);
          }}>
          {image ? <img src={image} alt="" loading="lazy" /> : <span className="thumbnail-placeholder">Photos coming soon</span>}
          <span className="rail-model">{displayName(product)}</span>
          <span>{product.color}</span>
          <strong>{zar(product.price)}</strong>
        </button>;
      }))}
    </div>
  </section>;
}
