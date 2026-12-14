// The brand butterfly, drawn as SVG. `id` must be unique if you draw it twice on one page.
export default function Butterfly({ id = 'wing', className = 'butterfly' }) {
  return (
    <svg className={className} viewBox="0 0 400 380" aria-hidden="true">
      <defs>
        <g id={id}>
          <path d="M200 175C170 70 70 10 28 70C-4 118 52 190 200 188Z" fill="#ff9dc0" />
          <path d="M196 172C170 100 100 60 62 92C40 112 70 160 196 178Z" fill="#ffd9e6" />
          <circle cx="90" cy="102" r="9" fill="#fff" opacity=".85" />
          <path d="M200 192C140 192 58 214 72 288C84 344 168 326 200 240Z" fill="#7cc4ee" />
          <path d="M194 206C150 208 100 224 106 270C112 300 160 292 194 236Z" fill="#a9d8f5" />
          <circle cx="118" cy="268" r="7" fill="#fff" opacity=".85" />
        </g>
      </defs>
      <g className="wing"><use href={`#${id}`} /></g>
      <g transform="translate(400 0) scale(-1 1)"><g className="wing"><use href={`#${id}`} /></g></g>
      <rect x="191" y="150" width="18" height="170" rx="9" fill="#17284a" />
      <circle cx="200" cy="142" r="13" fill="#17284a" />
      <path d="M196 132C188 108 172 96 160 92M204 132C212 108 228 96 240 92" stroke="#17284a" strokeWidth="3" fill="none" strokeLinecap="round" />
    </svg>
  );
}
