import { inflateSync } from 'zlib';
import { DEFAULT_PARTY_NAMES, normalizePartyName } from './default-parties';

export interface ParsedItem {
  productId: string;
  productName: string;
  quantity: number;
  rate: number;
  gstRate: number;
  unit: string;
  hsnCode: string;
}

export interface ParsedInvoice {
  isInterState?: boolean;
  invoiceNumber: string;
  date: string; // dd/mm/yyyy
  supplierName: string;
  items: ParsedItem[];
}

interface CatalogProduct {
  id: string;
  name: string;
  sku?: string;
  gstRate?: number;
  unit?: string;
  hsnCode?: string;
}

const UNITS = ['NOS', 'PCS', 'PC', 'MTR', 'METER', 'KG', 'BOX', 'SET', 'LTR', 'FT', 'BND', 'PKT', 'ROLL', 'BAG', 'DOZ'];
const SKIP =
  /^(total|sub\s*total|grand\s*total|round\s*off|cgst|sgst|igst|taxable|amount\s+in\s+words|date|dated|due\s+date|invoice\s*(no|number|date)|bill\s*(no|number|date)|rupees|gstin|pan\b|bank|ifsc|account|terms|page\s*\d|invoice|tax\s+invoice|bill\s+to|ship\s+to|buyer|seller|address|phone|mobile|email|state|hsn|description|s\.?\s*no|sr\.?\s*no|qty|quantity|rate|amount|discount|balance|paid|due|signatory|for\s|e\.?\s*&\s*o\.?\s*e|cust\s*id|irn\b|e-?way\b|transport|marketing|ack\b|lr\s*no|valid\s*till|toll\s*free|website|corp\s*add|distributors|billing\s*address|shipping\s*address|state\s*code|pin\s*code|credit\s*sales|original\s*copy|duplicate\s*copy|triplicate\s*copy|prepared\s*by|checked\s*by|branch\b|gross\s*amt|page\s*total|basic\s*amt|exc\.?\s*gst|inc\.?\s*gst|gst\s*amt|dis\s*(amt|adj)|p\s*&\s*f|tcs\s*amt)/i;

const num = (s: string) => parseFloat(s.replace(/,/g, ''));

/** Fallback text extraction if pdf-parse fails: pull Tj/TJ strings from raw + FlateDecode streams. */
export function extractTextFallback(buffer: Buffer): string {
  const chunks: string[] = [];
  const raw = buffer.toString('latin1');
  const streamRe = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let m: RegExpExecArray | null;
  const sources: string[] = [raw];
  while ((m = streamRe.exec(raw))) {
    try {
      sources.push(inflateSync(Buffer.from(m[1], 'latin1')).toString('latin1'));
    } catch {
      /* not a flate stream */
    }
  }
  for (const src of sources) {
    const tj = /\((?:\\.|[^()\\])*\)\s*(?:Tj|')/g;
    let t: RegExpExecArray | null;
    while ((t = tj.exec(src))) {
      chunks.push(
        t[0]
          .replace(/\s*(?:Tj|')$/, '')
          .slice(1, -1)
          .replace(/\\([()\\])/g, '$1') + '\n'
      );
    }
    const tjArr = /\[((?:\((?:\\.|[^()\\])*\)|[^\]])*)\]\s*TJ/g;
    while ((t = tjArr.exec(src))) {
      const parts = Array.from(t[1].matchAll(/\((?:\\.|[^()\\])*\)/g)).map((p) =>
        p[0].slice(1, -1).replace(/\\([()\\])/g, '$1')
      );
      if (parts.length) chunks.push(parts.join('') + '\n');
    }
    // line breaks from text positioning
    if (chunks.length) chunks.push('\n');
  }
  return chunks.join(' ').replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n');
}

function cleanName(raw: string): string {
  return raw
    .replace(/^\s*\d{1,3}[.)]\s*/, '') // serial number
    .replace(/\b\d{4,8}\b/g, ' ') // HSN codes
    .replace(/[₹|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[-–—:]+$/, '')
    .trim();
}

function matchProduct(name: string, products: CatalogProduct[]): CatalogProduct | undefined {
  const n = normalizePartyName(name);
  if (!n) return undefined;
  const exact = products.find(
    (p) => normalizePartyName(p.name) === n || (p.sku && normalizePartyName(p.sku) === n)
  );
  if (exact) return exact;
  const tokens = new Set(name.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length > 2));
  // Size/number tokens (500 vs 750 LTRS, 8 vs 12 LAYER) must match exactly,
  // otherwise fuzzy matching would merge different product variants.
  const numeric = (s: string) => new Set(s.toLowerCase().split(/[^a-z0-9]+/).filter((t) => /\d/.test(t)));
  const nameNums = numeric(name);
  let best: CatalogProduct | undefined;
  let bestScore = 0;
  for (const p of products) {
    const pNums = numeric(p.name);
    if (nameNums.size !== pNums.size || Array.from(nameNums).some((t) => !pNums.has(t))) continue;
    const pt = p.name.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length > 2);
    if (!pt.length) continue;
    const score = pt.filter((t) => tokens.has(t)).length / pt.length;
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return bestScore >= 0.6 ? best : undefined;
}

interface LineParse {
  name: string;
  quantity: number;
  rate: number;
  gstRate: number;
  unit: string;
  hsnCode: string;
}

/**
 * Structured supplier table (e.g. Surya Sales Corporation):
 * S.No | MATERIAL DESCRIPTION | HSN | Qty | L.Price | Dis% | Unit Price | Tax % | Amount
 * pdf-parse concatenates columns with no spaces, e.g.
 * "1HDPE WST WHITE 8 LAYER 500 LTRS3925901055.000.00%2500.00Inc-18.0012500.00"
 * (HSN 39259010, Qty 5, L.Price 5.00, Dis 0%, Unit 2500.00, Inc-18, Amt 12500).
 * "Inc-<gst>" means the unit price already includes GST, so the stored rate
 * (which the purchase form taxes on top) is converted to ex-GST.
 */
function parseStructuredLine(line: string): LineParse | null {
  const cleaned = line.replace(/₹/g, ' ').replace(/\s+/g, ' ').trim();
  const m = cleaned.match(
    /^\d+\s*(.+?)\s*(\d{8})\s*(\d+(?:\.\d+)?)\s*(\d+\.\d{2})\s*(\d+(?:\.\d+)?)%\s*([\d,]+\.\d{2})\s*(Inc|Exc)?\s*-?\s*((?:0|5|12|18|28)(?:\.\d{2})?)\s*([\d,]+\.\d{2})$/i
  );
  if (m) {
    const name = m[1].replace(/\s+/g, ' ').trim(); // keep size numbers (1000 LTRS)
    const quantity = num(m[3]);
    const discountPct = num(m[5]);
    const unitPrice = num(m[6]);
    const gstRate = num(m[8]);
    const amount = num(m[9]);
    if (!/[a-zA-Z]{3,}/.test(name) || quantity <= 0 || unitPrice < 0) return null;
    // Validate qty × unit price ≈ amount (allow discount already applied or not).
    const gross = quantity * unitPrice;
    const net = gross * (1 - discountPct / 100);
    const ok = [gross, net].some((v) => Math.abs(v - amount) <= Math.max(1, amount * 0.02));
    if (!ok) return null;
    const discounted = Math.abs(net - amount) < Math.abs(gross - amount) ? unitPrice * (1 - discountPct / 100) : unitPrice;
    const inclusive = /^inc$/i.test(m[7] || '');
    const rate = inclusive && gstRate > 0 ? Math.round((discounted / (1 + gstRate / 100)) * 100) / 100 : discounted;
    return { name, quantity, rate, gstRate, unit: 'NOS', hsnCode: m[2] };
  }
  // Free-goods row without HSN, zero rate:
  // "6FREE GOODS (Not For Sale) 1000LTR100.00%0.00Inc-18.000.00" (Qty 1, rate 0)
  const free = cleaned.match(
    /^\d+\s*(.+?)\s*(\d)\s*0\s*0\.00%\s*0\.00\s*(?:Inc|Exc)\s*-?\s*(\d+\.\d{2})(\d+\.\d{2})$/i
  );
  if (free && /free/i.test(free[1])) {
    return {
      name: free[1].replace(/\s+/g, ' ').trim(),
      quantity: num(free[2]),
      rate: 0,
      gstRate: num(free[3]),
      unit: 'NOS',
      hsnCode: '',
    };
  }
  return null;
}

function parseLine(line: string): LineParse | null {
  const cleaned = line.replace(/₹/g, ' ').replace(/\s+/g, ' ').trim();
  if (cleaned.length < 4 || SKIP.test(cleaned)) return null;

  const tokens = Array.from(cleaned.matchAll(/-?\d[\d,]*(?:\.\d+)?%?/g));
  const numbers = tokens.map((t) => ({ value: num(t[0]), index: t.index ?? 0, raw: t[0] }));
  const plain = numbers.filter((n) => !n.raw.endsWith('%'));
  if (plain.length < 2) return null;

  const gstToken = numbers.find((n) => n.raw.endsWith('%') && [0, 5, 12, 18, 28].includes(n.value));
  const gstRate = gstToken ? gstToken.value : 18;
  const unitMatch = cleaned.toUpperCase().match(new RegExp(`\\b(${UNITS.join('|')})\\b`));
  const unit = unitMatch ? (unitMatch[1] === 'PC' ? 'PCS' : unitMatch[1]) : 'NOS';
  const hsn = cleaned.slice(0, plain[plain.length-1].index).match(/\b(\d{4}|\d{8})\b/)?.[1] || '';

  // Try qty × rate ≈ amount (last number), allowing GST-inclusive amount.
  let quantity = 0;
  let rate = 0;
  let nameEnd = plain[0].index;
  const amount = plain[plain.length - 1].value;
  let found = false;
  outer: for (let i = plain.length - 2; i >= 0; i--) {
    for (let j = i - 1; j >= 0; j--) {
      const r = plain[i].value;
      const q = plain[j].value;
      if (q <= 0 || q > 100000 || r <= 0) continue;
      const taxable = q * r;
      if (
        Math.abs(taxable - amount) <= Math.max(1, amount * 0.02) ||
        Math.abs(taxable * (1 + gstRate / 100) - amount) <= Math.max(1, amount * 0.02)
      ) {
        quantity = q;
        rate = r;
        nameEnd = plain[j].index;
        found = true;
        break outer;
      }
    }
  }
  if (!found) {
    // Fallback: last two numbers are qty and rate (no amount column).
    if (plain.length === 2) {
      quantity = plain[0].value;
      rate = plain[1].value;
      nameEnd = plain[0].index;
    } else {
      // qty, rate, amount without exact match (discounts etc.): take 3rd/2nd last.
      quantity = plain[plain.length - 3].value;
      rate = plain[plain.length - 2].value;
      nameEnd = plain[plain.length - 3].index;
    }
    if (quantity <= 0 || rate <= 0 || quantity > 100000) return null;
  }

  const name = cleanName(cleaned.slice(0, nameEnd));
  // Name must contain letters and not be a header/total fragment.
  if (!/[a-zA-Z]{3,}/.test(name) || SKIP.test(name)) return null;
  return { name, quantity, rate, gstRate, unit, hsnCode: hsn };
}

export function parseInvoiceText(text: string, products: CatalogProduct[] = []): ParsedInvoice {
  const normalized = text.replace(/\r/g, '').replace(/\t/g, ' ');

  // Prefer explicit sales/invoice numbers; never the E-way Bill / Ack / LR no.
  const invoiceNumber =
    normalized.match(/(?:credit\s*sales|sales|tax\s*invoice|invoice|inv)\s*(?:no\.?|number|#)\s*[:#-]?\s*([A-Z0-9][A-Z0-9/-]{1,30})/i)?.[1] ||
    normalized.match(/(?<!e-?way\s)(?:bill)\s*(?:no\.?|number|#)\s*[:#-]?\s*([A-Z0-9][A-Z0-9/-]{1,30})/i)?.[1] ||
    normalized.match(/(?:invoice|inv)\s*[:#]\s*([A-Z0-9][A-Z0-9/-]{1,30})/i)?.[1] ||
    '';

  let date = '';
  const months = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
  const labelled = normalized.match(/\bDate\s*:\s*(\d{1,2})[-\s/](Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*[-\s,/]+(\d{4})\b/i);
  const d2 = labelled || normalized.match(/\b(\d{1,2})[-\s](Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*[-\s,]+(\d{4})\b/i);
  const d1 = normalized.match(/\b(\d{1,2})[/-](\d{1,2})[/-](20\d{2})\b/);
  const d3 = normalized.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if (d2) {
    date = `${d2[1]}/${months.indexOf(d2[2].toLowerCase()) + 1}/${d2[3]}`;
  } else if (d1 && +d1[1] <= 31 && +d1[2] <= 12) date = `${d1[1]}/${d1[2]}/${d1[3]}`;
  else if (d3) date = `${d3[3]}/${d3[2]}/${d3[1]}`;

  const isInterState = /\bigst\b/i.test(normalized) && !/\b(cgst|sgst)\b/i.test(normalized);
  const supplierName =
    DEFAULT_PARTY_NAMES.find((n) => normalizePartyName(normalized).includes(normalizePartyName(n))) || '';

  const lines = normalized.split('\n').map((l) => l.trim()).filter(Boolean);
  const items: ParsedItem[] = [];
  const seen = new Set<string>();

  const push = (p: LineParse) => {
    const key = `${normalizePartyName(p.name)}|${p.quantity}|${p.rate}`;
    if (seen.has(key)) return;
    seen.add(key);
    const product = matchProduct(p.name, products);
    items.push({
      productId: product?.id || '',
      productName: product?.name || p.name,
      quantity: p.quantity,
      rate: p.rate,
      gstRate: product?.gstRate ?? p.gstRate,
      unit: product?.unit || p.unit,
      hsnCode: product?.hsnCode || p.hsnCode,
    });
  };

  // Structured table rows first (also dedupes Original/Duplicate/Triplicate
  // copies of the same invoice). If any are found, they are the whole item
  // list — generic parsing of header/footer lines would only add junk.
  const structured = lines.map(parseStructuredLine).filter(Boolean) as LineParse[];
  if (structured.length) {
    structured.forEach(push);
    return { invoiceNumber, date, supplierName, items, isInterState };
  }

  for (let i = 0; i < lines.length; i++) {
    const parsed = parseLine(lines[i]);
    if (parsed) {
      push(parsed);
      continue;
    }
    // Multi-line layout: product name on one line, numbers on the next.
    const next = lines[i + 1];
    if (next && /^[\d\s.,₹%/-]+(?:NOS|PCS|PC|MTR|KG|BOX|SET|LTR|FT|BND|PKT|ROLL|BAG)?[\d\s.,₹%/-]*$/i.test(next) && /[a-zA-Z]{3,}/.test(lines[i]) && !SKIP.test(lines[i])) {
      const combined = parseLine(`${lines[i]} ${next}`);
      if (combined) {
        push(combined);
        i++;
      }
    }
  }

  return { invoiceNumber, date, supplierName, items, isInterState };
}
