// Crisp Chess.com-style circular SVG classification badges & Coach Avatar

export function getClassificationIconSvg(id, size = 20) {
  const s = size;
  const wrap = (bg, inner) =>
    `<svg width="${s}" height="${s}" viewBox="0 0 24 24" class="cls-icon-svg" aria-hidden="true">
      <circle cx="12" cy="12" r="11" fill="${bg}" />
      ${inner}
    </svg>`;

  switch (id) {
    case 'brilliant':
      return wrap(
        '#26c2a3',
        `<text x="12" y="16.5" text-anchor="middle" fill="#ffffff" font-family="Inter,system-ui,sans-serif" font-weight="900" font-size="13.5" letter-spacing="-1">!!</text>`
      );
    case 'great':
      return wrap(
        '#5c8bb0',
        `<text x="12" y="16.8" text-anchor="middle" fill="#ffffff" font-family="Inter,system-ui,sans-serif" font-weight="900" font-size="14.5">!</text>`
      );
    case 'tricky':
      return wrap(
        '#a855f7',
        `<text x="12" y="16.3" text-anchor="middle" fill="#ffffff" font-family="Inter,system-ui,sans-serif" font-weight="900" font-size="12.2" letter-spacing="-0.8">!?</text>`
      );
    case 'best':
      return wrap(
        '#81b64c',
        `<path d="M12 5.4l1.95 4.02 4.42.6-3.22 3.1.78 4.4L12 15.42l-3.93 2.1.78-4.4-3.22-3.1 4.42-.6z" fill="#ffffff"/>`
      );
    case 'excellent':
      return wrap(
        '#96bc4b',
        `<path d="M9.5 11.2V17h6.2c.8 0 1.5-.5 1.7-1.3l.8-3.4c.2-.9-.5-1.8-1.5-1.8h-3.1l.5-2.3c.1-.6-.3-1.2-.9-1.2-.4 0-.7.2-.9.5L9.5 11.2zM6.5 11.2h2v5.8h-2z" fill="#ffffff"/>`
      );
    case 'good':
      return wrap(
        '#96af8b',
        `<path d="M7.8 12.4l2.8 2.8 5.6-6" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`
      );
    case 'forced':
      return wrap(
        '#96af8b',
        `<path d="M7.5 12h8.2M12.5 8.2L16.3 12l-3.8 3.8" fill="none" stroke="#ffffff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>`
      );
    case 'book':
      return wrap(
        '#a88865',
        `<path d="M6.8 8.2c1.8-.6 3.7-.3 5.2.8 1.5-1.1 3.4-1.4 5.2-.8v7.8c-1.8-.6-3.7-.3-5.2.8-1.5-1.1-3.4-1.4-5.2-.8V8.2z" fill="none" stroke="#ffffff" stroke-width="1.7" stroke-linejoin="round"/><line x1="12" y1="9" x2="12" y2="16.6" stroke="#ffffff" stroke-width="1.5"/>`
      );
    case 'inaccuracy':
      return wrap(
        '#f7c631',
        `<text x="12" y="16.2" text-anchor="middle" fill="#1e1d1b" font-family="Inter,system-ui,sans-serif" font-weight="900" font-size="12" letter-spacing="-0.8">?!</text>`
      );
    case 'mistake':
      return wrap(
        '#e6912c',
        `<text x="12" y="16.8" text-anchor="middle" fill="#ffffff" font-family="Inter,system-ui,sans-serif" font-weight="900" font-size="14.5">?</text>`
      );
    case 'miss':
      return wrap(
        '#ff7769',
        `<path d="M8.5 8.5l7 7M15.5 8.5l-7 7" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round"/>`
      );
    case 'blunder':
      return wrap(
        '#ca3431',
        `<text x="12" y="16.2" text-anchor="middle" fill="#ffffff" font-family="Inter,system-ui,sans-serif" font-weight="900" font-size="12.5" letter-spacing="-1">??</text>`
      );
    default:
      return wrap(
        '#555350',
        `<circle cx="12" cy="12" r="3" fill="#ffffff"/>`
      );
  }
}

export const COACH_AVATAR_SVG = `
<svg viewBox="0 0 48 48" class="coach-avatar-svg" aria-hidden="true">
  <rect width="48" height="48" rx="10" fill="#3a3835"/>
  <circle cx="24" cy="19" r="9" fill="#81b64c"/>
  <path d="M12 42c1.5-8 6.5-12 12-12s10.5 4 12 12" fill="#81b64c" opacity="0.9"/>
  <path d="M21 17.5c0-1.5 1.3-2.5 3-2.5s3 1 3 2.5c0 1.2-.8 2-2 2.4V22h-2v-2.1c-1.2-.4-2-1.2-2-2.4z" fill="#1e1d1b"/>
  <path d="M19 14l2.5 2 2.5-3 2.5 3 2.5-2" fill="none" stroke="#f5f5f4" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
`;
