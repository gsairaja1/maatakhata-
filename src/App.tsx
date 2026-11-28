import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Mic,
  Search,
  RotateCcw,
  Wifi,
  WifiOff,
  Users,
  IndianRupee,
  Clock,
  ChevronRight,
} from 'lucide-react';
import {
  Customer,
  DraftReceipt,
  FilterMode,
  LanguageMode,
  Transaction,
} from './types/ledger';
import {
  addTransaction,
  initializeAndLoadLedger,
  resetDemoData,
  settleCustomerBaaki,
} from './db/ledgerDb';
import {
  formatTeluguConfirmationReadback,
  parseKiranaUtterance,
} from './utils/nluParser';
import { useVoiceEngine } from './hooks/useVoiceEngine';
import { CustomerLedgerDrawer } from './components/CustomerLedgerDrawer';
import { VoiceReceiptDrawer } from './components/VoiceReceiptDrawer';

const LANGUAGE_OPTIONS: { code: LanguageMode; label: string }[] = [
  { code: 'te-IN', label: 'తెలుగు + Eng' },
  { code: 'hi-IN', label: 'हिंदी + Eng' },
  { code: 'en-IN', label: 'English' },
];

export function App() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [language, setLanguage] = useState<LanguageMode>('te-IN');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('ALL');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);

  const [isVoiceDrawerOpen, setIsVoiceDrawerOpen] = useState(false);
  const [draft, setDraft] = useState<DraftReceipt | null>(null);
  const [savedReceipt, setSavedReceipt] = useState<{
    txn: Transaction;
    updatedTotalBaaki: number;
  } | null>(null);

  const voice = useVoiceEngine(language);

  // Load IndexedDB on mount
  useEffect(() => {
    let active = true;
    initializeAndLoadLedger()
      .then((data) => {
        if (!active) return;
        setCustomers(data.customers);
        setTransactions(data.transactions);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Online / Offline status listener
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const totalOutstandingBaaki = useMemo(
    () => customers.reduce((sum, c) => sum + c.outstandingBaaki, 0),
    [customers]
  );

  const activeCreditCustomersCount = useMemo(
    () => customers.filter((c) => c.outstandingBaaki > 0).length,
    [customers]
  );

  const todaysCashCollected = useMemo(() => {
    const todayStr = new Date().toDateString();
    return transactions
      .filter((t) => new Date(t.timestamp).toDateString() === todayStr)
      .reduce((sum, t) => sum + t.cash_paid, 0);
  }, [transactions]);

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return customers.filter((c) => {
      const matchesQuery = !q || c.name.toLowerCase().includes(q);
      if (!matchesQuery) return false;
      if (filterMode === 'BAAKI_PENDING') return c.outstandingBaaki > 0;
      if (filterMode === 'CASH_PAID') return c.outstandingBaaki === 0;
      return true;
    });
  }, [customers, searchQuery, filterMode]);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((t) => {
      const matchesQuery =
        !q ||
        t.customer_name.toLowerCase().includes(q) ||
        t.items.some((it) => it.name.toLowerCase().includes(q));
      if (!matchesQuery) return false;
      if (filterMode === 'BAAKI_PENDING') return t.remaining_credit > 0;
      if (filterMode === 'CASH_PAID') return t.remaining_credit === 0 && t.cash_paid > 0;
      return true;
    });
  }, [transactions, searchQuery, filterMode]);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) ?? null,
    [customers, selectedCustomerId]
  );

  const handleSaveTransaction = useCallback(
    async (receiptToSave?: DraftReceipt) => {
      const target = receiptToSave ?? draft;
      if (!target || target.status !== 'READY_TO_SAVE' || target.items.length === 0) {
        return;
      }

      const txnId = `txn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const customerName = target.customerName.trim() || 'Walk-in Customer';
      const customerId = `cust-${customerName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

      const newTxn: Transaction = {
        transaction_id: txnId,
        customer_id: customerId,
        customer_name: customerName,
        type: 'SALE',
        items: target.items,
        total_bill: target.total_bill,
        cash_paid: target.cash_paid,
        remaining_credit: target.remaining_credit,
        timestamp: new Date().toISOString(),
        raw_transcript: target.rawTranscript,
      };

      const res = await addTransaction(newTxn);
      setCustomers(res.customers);
      setTransactions(res.transactions);
      setDraft(null);
      setSavedReceipt({
        txn: newTxn,
        updatedTotalBaaki: res.updatedCustomer.outstandingBaaki,
      });
      voice.playSuccessChime();
      voice.resetVoiceErrors();
      voice.speakTelugu(`${customerName} khaatalo save ayindi.`);
    },
    [draft, voice]
  );

  const handleProcessUtterance = useCallback(
    (utterance: string) => {
      setSavedReceipt(null);
      const knownNames = customers.map((c) => c.name);
      const parsed = parseKiranaUtterance(utterance, draft, knownNames);

      if (parsed.isConfirmIntent && parsed.status === 'READY_TO_SAVE') {
        void handleSaveTransaction(parsed);
        return;
      }

      setDraft(parsed);

      if (parsed.items.length > 0) {
        const readback = formatTeluguConfirmationReadback(parsed);
        voice.speakTelugu(readback);
      } else {
        voice.triggerNoiseError();
      }
    },
    [customers, draft, handleSaveTransaction, voice]
  );

  const handleSettleBaaki = async (customerId: string, amount: number) => {
    const res = await settleCustomerBaaki(customerId, amount);
    setCustomers(res.customers);
    setTransactions(res.transactions);
    voice.playSuccessChime();
    voice.speakTelugu(
      `${res.updatedCustomer.name} ${amount} rupaayalu baaki kattaru.`
    );
  };

  const handleResetDemo = async () => {
    const res = await resetDemoData();
    setCustomers(res.customers);
    setTransactions(res.transactions);
    setDraft(null);
    setSavedReceipt(null);
    voice.resetVoiceErrors();
  };

  return (
    <div className="min-h-screen pb-28 bg-[#F4F4F5] text-[#111827]">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white border-b-2 border-[#111827]">
        <div className="max-w-4xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-amber-300 border-2 border-[#111827] rounded-xl shadow-brutal-sm flex items-center justify-center font-black text-xl">
              మా
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black leading-none tracking-tight">
                మాటఖాతా <span className="text-base font-extrabold text-gray-600">MaataKhata</span>
              </h1>
              <div className="flex items-center gap-2 mt-1">
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-extrabold rounded-md border border-[#111827] ${
                    isOnline ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-200 text-amber-950'
                  }`}
                >
                  {isOnline ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
                  {isOnline ? 'Online • Offline-Ready' : 'Offline Mode (Local DB)'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Language Toggle */}
            <div className="flex bg-[#F4F4F5] border-2 border-[#111827] rounded-xl p-0.5">
              {LANGUAGE_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  onClick={() => setLanguage(opt.code)}
                  className={`px-2.5 py-1.5 text-xs font-black rounded-lg transition-colors ${
                    language === opt.code
                      ? 'bg-[#111827] text-white'
                      : 'text-[#111827] hover:bg-gray-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              onClick={handleResetDemo}
              title="Reset Demo Data"
              aria-label="Reset Demo Data"
              className="min-h-[42px] min-w-[42px] flex items-center justify-center bg-white hover:bg-amber-100 border-2 border-[#111827] rounded-xl shadow-brutal-sm active:translate-y-0.5"
            >
              <RotateCcw className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-4 pt-5 space-y-6">
        {/* Hero Card: Total Outstanding Baaki */}
        <section className="bg-amber-300 border-2 border-[#111827] rounded-2xl p-5 shadow-brutal">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-black uppercase tracking-wider text-[#111827]/80">
                మొత్తం రావాల్సిన బాకీ • Total Outstanding Baaki
              </p>
              <div className="text-4xl sm:text-5xl font-black text-[#111827] mt-1">
                ₹{totalOutstandingBaaki.toLocaleString('en-IN')}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="bg-white border-2 border-[#111827] rounded-xl px-4 py-2.5 shadow-brutal-sm">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-gray-600">
                  <Users className="w-4 h-4" /> Credit Customers
                </div>
                <div className="text-2xl font-black mt-0.5">{activeCreditCustomersCount}</div>
              </div>
              <div className="bg-white border-2 border-[#111827] rounded-xl px-4 py-2.5 shadow-brutal-sm">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-700">
                  <IndianRupee className="w-4 h-4" /> Today&apos;s Cash
                </div>
                <div className="text-2xl font-black text-emerald-700 mt-0.5">
                  ₹{todaysCashCollected.toLocaleString('en-IN')}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Search & Filter Pills */}
        <section className="space-y-3">
          <div className="relative">
            <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search customer or item (e.g. Ramesh, Rice, Maggi)..."
              className="w-full min-h-[56px] pl-12 pr-4 bg-white border-2 border-[#111827] rounded-xl font-bold text-base shadow-brutal-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'ALL', label: 'All Entries' },
                { id: 'BAAKI_PENDING', label: 'Baaki Pending' },
                { id: 'CASH_PAID', label: 'Cash Paid' },
              ] as { id: FilterMode; label: string }[]
            ).map((pill) => (
              <button
                key={pill.id}
                onClick={() => setFilterMode(pill.id)}
                className={`min-h-[44px] px-4 py-2 rounded-xl border-2 border-[#111827] font-black text-sm shadow-brutal-sm ${
                  filterMode === pill.id
                    ? 'bg-[#111827] text-white'
                    : 'bg-white hover:bg-gray-100 text-[#111827]'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>
        </section>

        {isLoading ? (
          <div className="p-8 text-center font-black text-gray-600 bg-white border-2 border-[#111827] rounded-2xl">
            Loading Kirana Khata...
          </div>
        ) : (
          <>
            {/* Customer Khata Cards */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-black uppercase tracking-wider">
                  కస్టమర్ ఖాతాలు • Customer Ledgers ({filteredCustomers.length})
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {filteredCustomers.map((cust) => (
                  <button
                    key={cust.id}
                    onClick={() => setSelectedCustomerId(cust.id)}
                    className="min-h-[76px] p-4 bg-white hover:bg-amber-50 border-2 border-[#111827] rounded-xl shadow-brutal-sm flex items-center justify-between text-left active:translate-y-0.5"
                  >
                    <div>
                      <p className="text-lg font-black text-[#111827]">{cust.name}</p>
                      <p className="text-xs font-bold text-gray-600">
                        {cust.totalTransactions} entries
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="text-right">
                        <span
                          className={`text-xl font-black ${
                            cust.outstandingBaaki > 0 ? 'text-red-600' : 'text-emerald-700'
                          }`}
                        >
                          ₹{cust.outstandingBaaki}
                        </span>
                        <p className="text-[11px] font-extrabold uppercase text-gray-500">
                          {cust.outstandingBaaki > 0 ? 'Baaki' : 'Clear'}
                        </p>
                      </div>
                      <ChevronRight className="w-5 h-5 text-gray-500" />
                    </div>
                  </button>
                ))}
              </div>
            </section>

            {/* Recent Transactions List */}
            <section className="space-y-3">
              <h2 className="text-base font-black uppercase tracking-wider">
                ఇటీవలి లావాదేవీలు • Recent Transactions ({filteredTransactions.length})
              </h2>

              <div className="space-y-3">
                {filteredTransactions.map((txn) => (
                  <div
                    key={txn.transaction_id}
                    onClick={() => setSelectedCustomerId(txn.customer_id)}
                    className="cursor-pointer bg-white hover:bg-gray-50 border-2 border-[#111827] rounded-xl p-4 shadow-brutal-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-gray-200">
                      <div>
                        <span className="text-lg font-black text-[#111827]">
                          {txn.customer_name}
                        </span>
                        <span className="ml-2 inline-flex items-center gap-1 text-xs font-bold text-gray-500">
                          <Clock className="w-3.5 h-3.5" />
                          {new Date(txn.timestamp).toLocaleString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {txn.cash_paid > 0 && (
                          <span className="px-2.5 py-1 text-xs font-black bg-emerald-100 text-emerald-900 border-2 border-[#111827] rounded-lg">
                            Cash Paid ₹{txn.cash_paid}
                          </span>
                        )}
                        {txn.remaining_credit > 0 && (
                          <span className="px-2.5 py-1 text-xs font-black bg-red-100 text-red-900 border-2 border-[#111827] rounded-lg">
                            Baaki Added ₹{txn.remaining_credit}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-2.5 space-y-1">
                      {txn.items.map((item) => (
                        <div
                          key={item.id}
                          className="flex justify-between text-sm font-bold text-gray-800"
                        >
                          <span>
                            {item.name}{' '}
                            <span className="text-gray-500 font-semibold">
                              ({item.qty} {item.unit})
                            </span>
                          </span>
                          <span>₹{item.line_total ?? 0}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </main>

      {/* Sticky Bottom Voice Bar (72px tall) */}
      <div className="fixed bottom-0 inset-x-0 z-40 h-[72px] bg-white border-t-2 border-[#111827] px-4 flex items-center justify-center">
        <button
          onClick={() => setIsVoiceDrawerOpen(true)}
          className="w-full max-w-2xl h-[56px] bg-amber-300 hover:bg-amber-400 text-[#111827] border-2 border-[#111827] rounded-xl shadow-brutal-sm font-black text-lg flex items-center justify-center gap-3 active:translate-y-0.5"
        >
          <Mic className="w-6 h-6 stroke-[2.5]" />
          మాట్లాడండి / Tap to Speak
        </button>
      </div>

      {/* Drawers */}
      <CustomerLedgerDrawer
        customer={selectedCustomer}
        transactions={transactions}
        onClose={() => setSelectedCustomerId(null)}
        onSettleBaaki={handleSettleBaaki}
      />

      <VoiceReceiptDrawer
        isOpen={isVoiceDrawerOpen}
        onClose={() => setIsVoiceDrawerOpen(false)}
        voice={voice}
        draft={draft}
        onUpdateDraft={setDraft}
        onProcessUtterance={handleProcessUtterance}
        onSaveTransaction={() => handleSaveTransaction()}
        savedReceipt={savedReceipt}
        onClearSavedReceipt={() => setSavedReceipt(null)}
      />
    </div>
  );
}

export default App;
