import { DraftReceipt, LineItem } from '../types/ledger';

const NUMBER_WORDS: Record<string, number> = {
  oka: 1,
  okati: 1,
  ek: 1,
  one: 1,
  rendu: 2,
  do: 2,
  two: 2,
  rendunnara: 2.5,
  dhai: 2.5,
  moodu: 3,
  teen: 3,
  three: 3,
  moodunnara: 3.5,
  naalugu: 4,
  char: 4,
  four: 4,
  aidu: 5,
  paanch: 5,
  five: 5,
  aaru: 6,
  six: 6,
  edu: 7,
  seven: 7,
  enimidi: 8,
  eight: 8,
  tommidi: 9,
  nine: 9,
  padi: 10,
  ten: 10,
  ara: 0.5,
  ardha: 0.5,
  aadha: 0.5,
  half: 0.5,
  pav: 0.25,
  paavu: 0.25,
  muppaav: 0.75,
  okatinara: 1.5,
  dedh: 1.5,
};

const UNIT_MAP: Record<string, string> = {
  kilola: 'kg',
  kilolu: 'kg',
  kilo: 'kg',
  kg: 'kg',
  kgs: 'kg',
  packet: 'pkt',
  packets: 'pkt',
  packetlu: 'pkt',
  pkt: 'pkt',
  pkts: 'pkt',
  litre: 'ltr',
  litres: 'ltr',
  liter: 'ltr',
  liters: 'ltr',
  litrelu: 'ltr',
  ltr: 'ltr',
  gram: 'gm',
  grams: 'gm',
  gramulu: 'gm',
  gm: 'gm',
  gms: 'gm',
  piece: 'pcs',
  pieces: 'pcs',
  pcs: 'pcs',
};

interface ProductEntry {
  canonical: string;
  defaultUnit: string;
  aliases: string[];
}

const PRODUCT_DICTIONARY: ProductEntry[] = [
  { canonical: 'Rice', defaultUnit: 'kg', aliases: ['biyyam', 'rice', 'chawal'] },
  { canonical: 'Toor Dal', defaultUnit: 'kg', aliases: ['kandi pappu', 'kandipappu', 'pappu', 'toor dal', 'dal'] },
  { canonical: 'Cooking Oil', defaultUnit: 'ltr', aliases: ['noone', 'nune', 'cooking oil', 'oil', 'tel'] },
  { canonical: 'Sugar', defaultUnit: 'kg', aliases: ['panchadara', 'sugar', 'cheeni', 'shakkar'] },
  { canonical: 'Tata Salt', defaultUnit: 'pkt', aliases: ['tata salt'] },
  { canonical: 'Salt', defaultUnit: 'pkt', aliases: ['uppu', 'salt', 'namak'] },
  { canonical: 'Tea Powder', defaultUnit: 'pkt', aliases: ['tea podi', 'teapodi', 'tea powder', 'chai patti', 'tea'] },
  { canonical: 'Milk', defaultUnit: 'ltr', aliases: ['paalu', 'milk', 'doodh'] },
  { canonical: 'Maggi', defaultUnit: 'pkt', aliases: ['maggi', 'maggie'] },
  { canonical: 'Surf Excel', defaultUnit: 'pkt', aliases: ['surf excel', 'surfexcel', 'surf'] },
  { canonical: 'Parle-G', defaultUnit: 'pkt', aliases: ['parle-g', 'parle g', 'parleg'] },
  { canonical: 'Good Day', defaultUnit: 'pkt', aliases: ['good day', 'goodday'] },
  { canonical: 'Colgate', defaultUnit: 'pcs', aliases: ['colgate'] },
  { canonical: 'Atta', defaultUnit: 'kg', aliases: ['godhuma pindi', 'atta', 'aata'] },
  { canonical: 'Mirchi Powder', defaultUnit: 'pkt', aliases: ['kaaram', 'mirchi'] },
  { canonical: 'Soap', defaultUnit: 'pcs', aliases: ['sabbu', 'soap', 'santoor', 'lux', 'lifebuoy'] },
];

const CONFIRM_TOKENS = ['avunu', 'yes', 'save', 'confirm', 'ok', 'sare', 'ha', 'haan'];
const CASH_TOKENS = ['nagadu', 'cash', 'ichaaru', 'icharu', 'kattaru', 'paid', 'diya'];
const CREDIT_TOKENS = ['baaki', 'baki', 'udhaar', 'udhar', 'migathaadi', 'migathadi', 'pettandi', 'credit'];
const OVERRIDE_TOKENS = ['kaadu', 'kadu', 'nahi', 'change', 'not'];
const CURRENCY_TOKENS = ['rupaayalu', 'rupayalu', 'rupai', 'rupees', 'rupee', 'rs', 'inr'];

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function titleCase(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

export function enforceReceiptMath(
  items: LineItem[],
  cashPaid: number
): { total_bill: number; cash_paid: number; remaining_credit: number } {
  const total_bill = items.reduce((sum, item) => sum + (item.line_total ?? 0), 0);
  const safeCash = Math.max(0, Number.isFinite(cashPaid) ? cashPaid : 0);
  const remaining_credit = Math.max(0, total_bill - safeCash);
  return {
    total_bill,
    cash_paid: safeCash,
    remaining_credit,
  };
}

function extractAllNumbers(text: string): number[] {
  const lower = text.toLowerCase();
  const matches: number[] = [];
  const tokenRegex = /\b(\d+(?:\.\d+)?|[a-z]+)\b/g;
  let m: RegExpExecArray | null;
  while ((m = tokenRegex.exec(lower)) !== null) {
    const tok = m[1];
    if (/^\d+(?:\.\d+)?$/.test(tok)) {
      matches.push(parseFloat(tok));
    } else if (tok in NUMBER_WORDS) {
      matches.push(NUMBER_WORDS[tok]);
    }
  }
  return matches;
}

function findProductInClause(clause: string): ProductEntry | null {
  const lower = clause.toLowerCase();
  for (const prod of PRODUCT_DICTIONARY) {
    for (const alias of prod.aliases) {
      const rx = new RegExp(`\\b${escapeRegex(alias)}\\b`, 'i');
      if (rx.test(lower)) {
        return prod;
      }
    }
  }
  return null;
}

function parseItemClause(clause: string, index: number): LineItem | null {
  const prod = findProductInClause(clause);
  if (!prod) return null;

  const lower = clause.toLowerCase();

  // Extract unit if present
  let unit = prod.defaultUnit;
  for (const [unitWord, normalizedUnit] of Object.entries(UNIT_MAP)) {
    const rx = new RegExp(`\\b${escapeRegex(unitWord)}\\b`, 'i');
    if (rx.test(lower)) {
      unit = normalizedUnit;
      break;
    }
  }

  // Split around the matched product alias to separate qty (before product) and price (after product)
  let matchedAlias = prod.aliases[0];
  for (const alias of prod.aliases) {
    const rx = new RegExp(`\\b${escapeRegex(alias)}\\b`, 'i');
    if (rx.test(lower)) {
      matchedAlias = alias;
      break;
    }
  }

  const aliasIdx = lower.search(new RegExp(`\\b${escapeRegex(matchedAlias)}\\b`, 'i'));
  const beforeProduct = aliasIdx >= 0 ? lower.slice(0, aliasIdx) : '';
  const afterProduct = aliasIdx >= 0 ? lower.slice(aliasIdx + matchedAlias.length) : lower;

  const numsBefore = extractAllNumbers(beforeProduct);
  const numsAfter = extractAllNumbers(afterProduct);

  let qty = 1;
  if (numsBefore.length > 0) {
    qty = numsBefore[numsBefore.length - 1];
  }

  let line_total: number | null = null;
  if (numsAfter.length > 0) {
    line_total = numsAfter[0];
  } else {
    // Check if currency token appears before product without number after
    const hasCurrency = CURRENCY_TOKENS.some((c) =>
      new RegExp(`\\b${escapeRegex(c)}\\b`, 'i').test(lower)
    );
    if (hasCurrency && numsBefore.length >= 2) {
      qty = numsBefore[0];
      line_total = numsBefore[numsBefore.length - 1];
    }
  }

  return {
    id: `item-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 5)}`,
    name: prod.canonical,
    qty,
    unit,
    line_total,
  };
}

function extractCustomerName(rawText: string, knownCustomerNames: string[]): string {
  const lower = rawText.toLowerCase();

  // Pattern 1: "<Name> khaatalo ..." or "<Name> khata ..."
  const khataMatch = rawText.match(/\b([a-zA-Z]+)\s+(?:khaatalo|khatalo|khata\s*lo|khata)\b/i);
  if (khataMatch && khataMatch[1]) {
    const candidate = khataMatch[1].trim();
    if (!NUMBER_WORDS[candidate.toLowerCase()] && !UNIT_MAP[candidate.toLowerCase()]) {
      return titleCase(candidate);
    }
  }

  // Pattern 2: Known customer name mentioned at start or anywhere
  for (const name of knownCustomerNames) {
    const rx = new RegExp(`\\b${escapeRegex(name)}\\b`, 'i');
    if (rx.test(lower)) {
      return titleCase(name);
    }
  }

  // Pattern 3: First capitalized word if not a product/number/intent
  const firstWordMatch = rawText.trim().match(/^([A-Z][a-z]{2,})\b/);
  if (firstWordMatch) {
    const w = firstWordMatch[1];
    const wLow = w.toLowerCase();
    const isProd = PRODUCT_DICTIONARY.some((p) => p.aliases.includes(wLow));
    if (!isProd && !(wLow in NUMBER_WORDS) && !OVERRIDE_TOKENS.includes(wLow)) {
      return titleCase(w);
    }
  }

  return '';
}

function finalizeDraft(
  customerName: string,
  items: LineItem[],
  cashPaid: number,
  rawTranscript: string
): DraftReceipt {
  const missingIdx = items.findIndex((it) => it.line_total === null || it.line_total <= 0);
  if (missingIdx !== -1) {
    const missingItem = items[missingIdx];
    const math = enforceReceiptMath(items, cashPaid);
    return {
      customerName,
      items,
      ...math,
      status: 'NEEDS_CLARIFICATION',
      clarificationPrompt: `${missingItem.name} dhara entha?`,
      missingPriceItemIndex: missingIdx,
      rawTranscript,
    };
  }

  const math = enforceReceiptMath(items, cashPaid);
  return {
    customerName: customerName || 'Walk-in Customer',
    items,
    ...math,
    status: items.length > 0 ? 'READY_TO_SAVE' : 'EMPTY',
    rawTranscript,
  };
}

export function parseKiranaUtterance(
  transcript: string,
  activeDraft: DraftReceipt | null,
  knownCustomerNames: string[] = []
): DraftReceipt {
  const clean = transcript.trim();
  const lower = clean.toLowerCase();

  if (!clean) {
    return (
      activeDraft ?? {
        customerName: '',
        items: [],
        total_bill: 0,
        cash_paid: 0,
        remaining_credit: 0,
        status: 'EMPTY',
        rawTranscript: '',
      }
    );
  }

  // 1. Voice confirmation check ("Avunu", "Yes", "Save") when draft is ready
  if (
    activeDraft &&
    activeDraft.status === 'READY_TO_SAVE' &&
    CONFIRM_TOKENS.some((tok) => new RegExp(`\\b${tok}\\b`, 'i').test(lower)) &&
    activeDraft.items.length > 0 &&
    !findProductInClause(clean)
  ) {
    return {
      ...activeDraft,
      isConfirmIntent: true,
      rawTranscript: clean,
    };
  }

  // 2. Missing price clarification follow-up ("35 rupaayalu" or "35")
  if (
    activeDraft &&
    activeDraft.status === 'NEEDS_CLARIFICATION' &&
    typeof activeDraft.missingPriceItemIndex === 'number'
  ) {
    const nums = extractAllNumbers(clean);
    if (nums.length > 0 && !findProductInClause(clean)) {
      const price = nums[nums.length - 1];
      const updatedItems = activeDraft.items.map((item, idx) =>
        idx === activeDraft.missingPriceItemIndex ? { ...item, line_total: price } : item
      );
      return finalizeDraft(
        activeDraft.customerName,
        updatedItems,
        activeDraft.cash_paid,
        clean
      );
    }
  }

  // 3. Conversational Override ("Kaadu, 50 kaadu 100 ichaaru" or "cash 100")
  const hasOverride = OVERRIDE_TOKENS.some((t) => new RegExp(`\\b${t}\\b`, 'i').test(lower));
  const hasCashToken = CASH_TOKENS.some((t) => new RegExp(`\\b${t}\\b`, 'i').test(lower));
  if (
    activeDraft &&
    activeDraft.items.length > 0 &&
    (hasOverride || (hasCashToken && !findProductInClause(clean)))
  ) {
    const nums = extractAllNumbers(clean);
    if (nums.length > 0) {
      const newCash = nums[nums.length - 1];
      return finalizeDraft(activeDraft.customerName, activeDraft.items, newCash, clean);
    }
  }

  // 4. Fresh Multi-Item Entry Parsing
  const customerName = extractCustomerName(clean, knownCustomerNames);

  // Remove "<Name> khaatalo" prefix for cleaner item/cash clause parsing
  const strippedForClauses = clean.replace(
    /\b[a-zA-Z]+\s+(?:khaatalo|khatalo|khata\s*lo|khata)\b/gi,
    ''
  );

  const rawClauses = strippedForClauses
    .split(/[.,;]+|\band\b|\bmariyu\b/i)
    .map((c) => c.trim())
    .filter(Boolean);

  const items: LineItem[] = [];
  let cashPaid = 0;

  for (let i = 0; i < rawClauses.length; i++) {
    const clause = rawClauses[i];
    const clauseLower = clause.toLowerCase();

    const prod = findProductInClause(clause);
    if (prod) {
      const parsedItem = parseItemClause(clause, i);
      if (parsedItem) {
        items.push(parsedItem);
      }
      continue;
    }

    // Check if this clause specifies cash paid
    const isCashClause = CASH_TOKENS.some((t) =>
      new RegExp(`\\b${escapeRegex(t)}\\b`, 'i').test(clauseLower)
    );
    const isCreditOnlyClause =
      CREDIT_TOKENS.some((t) => new RegExp(`\\b${escapeRegex(t)}\\b`, 'i').test(clauseLower)) &&
      !isCashClause;

    if (isCashClause && !isCreditOnlyClause) {
      const nums = extractAllNumbers(clause);
      if (nums.length > 0) {
        cashPaid = nums[nums.length - 1];
      }
    }
  }

  // Fallback: if no items found in split clauses, try full text as single clause
  if (items.length === 0) {
    const singleItem = parseItemClause(strippedForClauses, 0);
    if (singleItem) {
      items.push(singleItem);
    }
  }

  return finalizeDraft(customerName, items, cashPaid, clean);
}

export function formatTeluguConfirmationReadback(draft: DraftReceipt): string {
  if (draft.status === 'NEEDS_CLARIFICATION' && draft.clarificationPrompt) {
    return draft.clarificationPrompt;
  }
  const customer = draft.customerName || 'Customer';
  if (draft.remaining_credit === 0) {
    return `${customer} khaatalo ${draft.total_bill} rupaayalu bil ayindi. Mothham ${draft.cash_paid} rupaayalu nagadu ichaaru. Save cheyana?`;
  }
  return `${customer} khaatalo ${draft.total_bill} rupaayalu bil ayindi. ${draft.cash_paid} rupaayalu nagadu, inka ${draft.remaining_credit} rupaayalu baaki. Save cheyana?`;
}
