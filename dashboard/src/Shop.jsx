// The shop as a customer sees it. The notice shows what the verifier actually measured.
const items = [['Pixel Hoodie', '₹2,349', 'hoodie'], ['Lo-fi Headphones', '₹1,199', 'phones'], ['Chrome Bottle', '₹999', 'bottle'], ['Matcha Kit', '₹1,749', 'cup']];
const art = {
  hoodie: <><path d="M30 34 44 22h32l14 12 14 34-16 7-4-12v37H36V63l-4 12-16-7z" fill="#ff5a3c" /><path d="M44 22c0 16 32 16 32 0-4-10-28-10-32 0z" fill="#b8230b" /><path d="M46 74h28l4 14H42z" fill="#d83a1d" /></>,
  phones: <><path d="M28 66V56a32 32 0 0 1 64 0v10" fill="none" stroke="#17131f" strokeWidth="9" /><rect x="18" y="58" width="22" height="34" rx="10" fill="#7a5cff" /><rect x="80" y="58" width="22" height="34" rx="10" fill="#7a5cff" /></>,
  bottle: <><rect x="50" y="12" width="20" height="14" rx="3" fill="#17131f" /><path d="M48 28h24c8 6 10 12 10 20v44c0 6-4 9-9 9H47c-5 0-9-3-9-9V48c0-8 2-14 10-20z" fill="#b9c4cf" /><path d="M46 44v46" stroke="#fff" strokeWidth="6" strokeLinecap="round" /></>,
  cup: <><path d="M26 46h60l-7 40c-1 7-6 11-13 11H46c-7 0-12-4-13-11z" fill="#17131f" /><ellipse cx="56" cy="46" rx="30" ry="9" fill="#9fcf3c" /><path d="M86 54c16-2 16 22-3 22" fill="none" stroke="#17131f" strokeWidth="7" /></>,
};
export default function Shop({ story }) {
  const bad = story.incident && !['healthy', 'shipped', 'breaking'].includes(story.app);
  const down = ['breaking', 'starting'].includes(story.app);
  const text = bad ? story.incident.measured : down ? 'Something just changed…' : story.app === 'broken' || story.app === 'detecting' ? 'Something feels off…' : 'Everything works';
  return (
    <div className={`phone ${bad ? 'bad' : ''}`} aria-label="The shop, as customers see it">
      <header><b>drip.</b><span>Bag 2</span></header>
      <div className="items">{items.map(([n, p, k]) => <div key={k}><svg viewBox="0 0 120 112" aria-hidden="true">{art[k]}</svg><span>{n}</span><b>{p}</b></div>)}</div>
      <p className="notice" role="status">{bad && <small>{story.incident.label}? Nope.</small>}{text}</p>
    </div>
  );
}
