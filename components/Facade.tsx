/** Original demo artwork, drawn from the listing id. Replaced by real photos once an agency uploads them. */
const SKY = [['#dfe6ec', '#10243A', '#2b4a68'], ['#10243A', '#1d3a57', '#2b4a68'], ['#eadfc9', '#10243A', '#34526e'], ['#c9d5de', '#23405c', '#10243A']];
export function Facade({ id, type }: { id: number; type: string }) {
  let s = (id * 48271) % 2147483647; const r = () => (s = (s * 48271) % 2147483647) / 2147483647; r();
  const [sky, a, b] = SKY[id % 4], dark = sky === '#10243A', lit = '#C7A56A', pane = dark ? '#3c5c7b' : '#5d7c97';
  const tower = (x: number, w: number, h: number, fill: string, key: string) => {
    const cols = Math.max(2, Math.floor(w / 15)), rows = Math.floor((h - 16) / 16), cw = w / cols, top = 240 - h;
    return <g key={key}><rect x={x} y={top} width={w} height={h} fill={fill} />
      {Array.from({ length: rows * cols }, (_, i) => <rect key={i} x={x + (i % cols) * cw + cw * .22} y={top + 10 + Math.floor(i / cols) * 16} width={cw * .56} height="9" fill={r() > .8 ? lit : pane} opacity={r() * .4 + .6} />)}</g>;
  };
  const low = ['villa', 'townhouse'].includes(type), wide = ['warehouse', 'retail'].includes(type);
  return <svg viewBox="0 0 400 270" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className="facade">
    <rect width="400" height="270" fill={sky} />
    <circle cx={60 + r() * 280} cy={50 + r() * 30} r="20" fill={dark ? '#F4F6F8' : lit} opacity={dark ? .9 : .75} />
    {type === 'land' ? <><path d="M0 200 Q110 150 220 195 T400 175 V270 H0Z" fill={b} opacity=".5" /><path d="M90 215 L300 200 L335 236 L70 248Z" fill="none" stroke={lit} strokeWidth="3" strokeDasharray="9 6" /></>
      : low ? <>{Array.from({ length: type === 'villa' ? 1 : 3 }, (_, i) => { const w = type === 'villa' ? 250 : 104, x = type === 'villa' ? 75 : 40 + i * 110, h = 92 + r() * 22; return <g key={i}>
          <rect x={x} y={240 - h} width={w} height={h} fill={i % 2 ? b : a} /><rect x={x + w * .1} y={240 - h - 22} width={w * .45} height="22" fill={b} />
          {[.14, .42, .7].map((k, j) => <path key={j} d={`M${x + w * k} 240 V${200} a${w * .08} ${w * .08} 0 0 1 ${w * .16} 0 V240Z`} fill={j === 1 ? lit : pane} />)}
          {[.14, .42, .7].map((k, j) => <rect key={j} x={x + w * k} y={240 - h + 12} width={w * .16} height="18" fill={pane} />)}</g>; })}</>
      : wide ? <><path d="M50 150 L200 118 L350 150 V240 H50Z" fill={a} />{[0, 1, 2, 3].map(i => <rect key={i} x={72 + i * 68} y="178" width="50" height="62" fill={i === id % 4 ? lit : pane} />)}</>
      : <>{tower(20 + r() * 20, 70, 90 + r() * 50, b, 'l')}{tower(300, 76, 80 + r() * 70, b, 'r')}{tower(130 + r() * 30, 96 + r() * 24, 165 + r() * 45, a, 'm')}</>}
    <rect y="240" width="400" height="30" fill={dark ? '#0b1a2b' : '#b9c4cd'} />
  </svg>;
}
