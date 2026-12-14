const draftKey = 'editsvgcode.local.draft.v1';

export const blankSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">\n  \n</svg>';

const example = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 320">
  <defs>
    <linearGradient id="sky" x2="0" y2="1">
      <stop stop-color="#172d50"/>
      <stop offset="1" stop-color="#466887"/>
    </linearGradient>
  </defs>
  <rect width="480" height="320" rx="20" fill="url(#sky)"/>
  <circle cx="354" cy="94" r="39" fill="#f5d8a6"/>
  <path d="M0 240 117 112 223 228 293 158 480 277V300Q480 320 460 320H20Q0 320 0 300Z"
    fill="#244666"/>
  <path d="M0 284 100 231 178 278 320 201 480 265V300Q480 320 460 320H20Q0 320 0 300Z"
    fill="#18344d"/>
  <path d="m95 136 22-24 26 27-22-6-12 8Z" fill="#d5e9e9"/>
</svg>`;

export interface DraftData {
  name: string;
  svg: string;
}

export function loadDraft(): DraftData {
  try {
    const raw = localStorage.getItem(draftKey);
    const saved = raw && JSON.parse(raw);
    if (saved && typeof saved.name === 'string' && typeof saved.svg === 'string') return saved;
  } catch {
    // The editor remains usable when the browser blocks local storage.
  }
  return { name: '山景示例.svg', svg: example };
}

export function saveDraft(draft: DraftData) {
  localStorage.setItem(draftKey, JSON.stringify(draft));
}
