// Code 39 barcode rendering as inline SVG — no external library needed.
// Code 39 covers A-Z, 0-9 and - . $ / + % space, which fits SKUs and
// most shop barcodes. Unsupported characters are replaced with '-'.
// USB/Bluetooth scanners act as keyboards, so scanning into the invoice
// barcode box (which listens for Enter) adds the product automatically.

// Each character: 9 elements (bar,space,bar,space,...bar), n=narrow, w=wide.
const CODE39: Record<string, string> = {
  '0': 'nnnwwnwnn', '1': 'wnnwnnnnw', '2': 'nnwwnnnnw', '3': 'wnwwnnnnn',
  '4': 'nnnwwnnnw', '5': 'wnnwwnnnn', '6': 'nnwwwnnnn', '7': 'nnnwnnwnw',
  '8': 'wnnwnnwnn', '9': 'nnwwnnwnn',
  A: 'wnnnnwnnw', B: 'nnwnnwnnw', C: 'wnwnnwnnn', D: 'nnnnwwnnw',
  E: 'wnnnwwnnn', F: 'nnwnwwnnn', G: 'nnnnnwwnw', H: 'wnnnnwwnn',
  I: 'nnwnnwwnn', J: 'nnnnwwwnn', K: 'wnnnnnnww', L: 'nnwnnnnww',
  M: 'wnwnnnnwn', N: 'nnnnwnnww', O: 'wnnnwnnwn', P: 'nnwnwnnwn',
  Q: 'nnnnnnwww', R: 'wnnnnnwwn', S: 'nnwnnnwwn', T: 'nnnnwnwwn',
  U: 'wwnnnnnnw', V: 'nwwnnnnnw', W: 'wwwnnnnnn', X: 'nwnnwnnnw',
  Y: 'wwnnwnnnn', Z: 'nwwnwnnnn',
  '-': 'nwnnnnwnw', '.': 'wwnnnnwnn', ' ': 'nwwnnnwnn',
  $: 'nwnwnwnnn', '/': 'nwnwnnnwn', '+': 'nwnnnwnwn', '%': 'nnnwnwnwn',
  '*': 'nwnnwnwnn',
};

export function normalizeBarcodeValue(value: string): string {
  return String(value || '')
    .toUpperCase()
    .split('')
    .map((c) => (CODE39[c] ? c : '-'))
    .join('')
    .trim() || 'NO-CODE';
}

/** Returns an SVG string for the barcode (without the human-readable text). */
export function barcodeSvg(value: string, height = 56, narrow = 2, wide = 5): string {
  const code = `*${normalizeBarcodeValue(value)}*`;
  let x = 0;
  const rects: string[] = [];
  for (const ch of code) {
    const pattern = CODE39[ch];
    for (let i = 0; i < pattern.length; i++) {
      const w = pattern[i] === 'w' ? wide : narrow;
      if (i % 2 === 0) rects.push(`<rect x="${x}" y="0" width="${w}" height="${height}" fill="#000"/>`);
      x += w;
    }
    x += narrow; // inter-character gap
  }
  const width = x - narrow;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="100%" height="${height}" preserveAspectRatio="none" role="img" aria-label="Barcode ${normalizeBarcodeValue(value)}">${rects.join('')}</svg>`;
}

export type BarcodeLabelProduct = {
  name: string;
  sku?: string;
  barcode?: string | null;
  sellingPrice?: number;
  mrp?: number;
  unit?: string;
};

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Opens a print window with barcode labels (one product × copies, or many products). */
export function printBarcodeLabels(
  products: BarcodeLabelProduct[],
  copies = 1,
  companyName = 'SRI VAISHNAVI TRADERS'
) {
  const labels: string[] = [];
  for (const p of products) {
    const code = (p.barcode && p.barcode.trim()) || p.sku || p.name;
    for (let i = 0; i < Math.max(1, copies); i++) {
      labels.push(`
        <div class="label">
          <div class="company">${esc(companyName)}</div>
          <div class="name">${esc(p.name)}</div>
          ${barcodeSvg(code, 52)}
          <div class="code">${esc(normalizeBarcodeValue(code))}</div>
          <div class="price">${p.sellingPrice ? `₹${Number(p.sellingPrice).toLocaleString('en-IN')}` : ''}${p.unit ? ` / ${esc(p.unit)}` : ''}${p.mrp && p.mrp !== p.sellingPrice ? ` &nbsp; MRP ₹${Number(p.mrp).toLocaleString('en-IN')}` : ''}</div>
        </div>`);
    }
  }
  const win = window.open('', '_blank', 'width=900,height=700');
  if (!win) return false;
  win.document.write(`<!DOCTYPE html><html><head><title>Barcode Labels</title>
    <style>
      body{font-family:Arial,sans-serif;margin:12px}
      .grid{display:flex;flex-wrap:wrap;gap:10px}
      .label{width:220px;border:1px dashed #999;border-radius:8px;padding:10px;text-align:center;page-break-inside:avoid}
      .company{font-size:10px;font-weight:bold;letter-spacing:1px;color:#444}
      .name{font-size:13px;font-weight:bold;margin:4px 0 6px;min-height:32px}
      .code{font-family:monospace;font-size:13px;letter-spacing:2px;margin-top:4px}
      .price{font-size:14px;font-weight:bold;margin-top:2px}
      @media print{button{display:none}body{margin:0}}
    </style></head><body>
    <button onclick="window.print()" style="padding:10px 18px;font-size:15px;margin-bottom:12px;cursor:pointer">🖨️ Print Labels</button>
    <div class="grid">${labels.join('')}</div>
    <script>window.onload=function(){setTimeout(function(){window.print()},300)}</script>
    </body></html>`);
  win.document.close();
  return true;
}
