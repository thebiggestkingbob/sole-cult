import { ArrowRight } from 'lucide-react';

export const featuredPair = 'Nike Dunk Low Panda';

export default function CampaignOpening({ onEnquire, onSelect }: {
  onEnquire: () => void;
  onSelect: (index: number) => void;
}) {
  return <>
    <div className="opening-art" role="img" aria-label="Black and white Nike Dunk Low floating in front of sculptural ivory, chrome and black SOLE CULT lettering">
      <div className="opening-artwork" />
    </div>
    <div className="opening-controls">
      <p className="opening-eyebrow">Next up</p>
      <h1><button className="opening-pair" aria-label={`Enquire about ${featuredPair}`} onClick={onEnquire}>
        Nike Dunk Low<br /><span>Panda <ArrowRight aria-hidden="true" strokeWidth={1.45} /></span>
      </button></h1>
      <div className="opening-progress" aria-label="Showroom selection">
        <button aria-label="Show Nike Air Force 1 ’07" onClick={() => onSelect(0)} />
        <button aria-label="Nike Dunk Low Panda campaign" aria-current="true" onClick={onEnquire} />
        <button aria-label="Show Nike Dunk Low Brown / Sail" onClick={() => onSelect(3)} />
        <button aria-label="Show New Balance 9060" onClick={() => onSelect(1)} />
      </div>
    </div>
  </>;
}
