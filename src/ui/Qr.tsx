// A QR code drawn as one SVG path (dark modules only), so it stays sharp at any size.

import { useMemo } from 'react';
import qrcode from 'qrcode-generator';

/** The public address of the site, without the ?demo part. */
export const SITE_URL = 'https://turneu-cornu.web.app';

export function Qr({ text = SITE_URL, size = 200, label }: { text?: string; size?: number; label?: string }) {
  const { n, d } = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    const count = qr.getModuleCount();
    let path = '';
    for (let r = 0; r < count; r++) for (let c = 0; c < count; c++) if (qr.isDark(r, c)) path += `M${c + 2} ${r + 2}h1v1h-1z`;
    return { n: count + 4, d: path };
  }, [text]);
  return (
    <svg className="qr" width={size} height={size} viewBox={`0 0 ${n} ${n}`} role="img" aria-label={label ?? `Cod QR: ${text}`} shapeRendering="crispEdges">
      <rect width={n} height={n} fill="#fff" />
      <path d={d} fill="#18191e" />
    </svg>
  );
}
