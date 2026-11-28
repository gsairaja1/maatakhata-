export type LanguageMode = 'te-IN' | 'hi-IN' | 'en-IN';

export interface LineItem {
  id: string;
  name: string;
  qty: number;
  unit: string;
  line_total: number | null;
}

export type TransactionType = 'SALE' | 'SETTLEMENT';

export interface Transaction {
  transaction_id: string;
  customer_id: string;
  customer_name: string;
  type: TransactionType;
  items: LineItem[];
  total_bill: number;
  cash_paid: number;
  remaining_credit: number;
  timestamp: string;
  raw_transcript?: string;
}

export interface Customer {
  id: string;
  name: string;
  phone?: string;
  outstandingBaaki: number;
  lastUpdated: string;
  totalTransactions: number;
}

export type DraftStatus = 'EMPTY' | 'NEEDS_CLARIFICATION' | 'READY_TO_SAVE' | 'SAVED';

export interface DraftReceipt {
  customerName: string;
  items: LineItem[];
  total_bill: number;
  cash_paid: number;
  remaining_credit: number;
  status: DraftStatus;
  clarificationPrompt?: string;
  missingPriceItemIndex?: number;
  rawTranscript: string;
  isConfirmIntent?: boolean;
}

export type FilterMode = 'ALL' | 'BAAKI_PENDING' | 'CASH_PAID';
