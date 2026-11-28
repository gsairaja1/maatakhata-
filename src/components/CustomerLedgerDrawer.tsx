import React, { useState } from 'react';
import { X, IndianRupee, CheckCircle2, Clock } from 'lucide-react';
import { Customer, Transaction } from '../types/ledger';

interface CustomerLedgerDrawerProps {
  customer: Customer | null;
  transactions: Transaction[];
  onClose: () => void;
  onSettleBaaki: (customerId: string, amount: number) => Promise<void>;
}

export const CustomerLedgerDrawer: React.FC<CustomerLedgerDrawerProps> = ({
  customer,
  transactions,
  onClose,
  onSettleBaaki,
}) => {
  const [settleAmount, setSettleAmount] = useState('');
  const [isSettling, setIsSettling] = useState(false);

  if (!customer) return null;

  const customerTxns = transactions.filter((t) => t.customer_id === customer.id);

  const handleSettle = async (amount: number) => {
    if (amount <= 0 || isSettling) return;
    setIsSettling(true);
    try {
      await onSettleBaaki(customer.id, amount);
      setSettleAmount('');
    } finally {
      setIsSettling(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4">
      <div className="w-full max-w-xl max-h-[90vh] flex flex-col bg-white border-2 border-[#111827] rounded-t-2xl sm:rounded-2xl shadow-brutal-lg overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-amber-300 border-b-2 border-[#111827]">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#111827]/80">
              ఖాతా వివరాలు • Customer Khata
            </p>
            <h2 className="text-2xl font-black text-[#111827]">{customer.name}</h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close customer drawer"
            className="min-h-[48px] min-w-[48px] flex items-center justify-center bg-white border-2 border-[#111827] rounded-xl shadow-brutal-sm active:translate-y-0.5"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Balance & Settle Baaki */}
        <div className="p-5 bg-[#F4F4F5] border-b-2 border-[#111827]">
          <div className="flex flex-wrap items-center justify-between gap-4 bg-white border-2 border-[#111827] rounded-xl p-4 shadow-brutal-sm">
            <div>
              <span className="text-xs font-bold uppercase text-gray-600">
                మొత్తం బాకీ • Outstanding Baaki
              </span>
              <div
                className={`text-3xl font-black mt-0.5 ${
                  customer.outstandingBaaki > 0 ? 'text-red-600' : 'text-emerald-700'
                }`}
              >
                ₹{customer.outstandingBaaki.toLocaleString('en-IN')}
              </div>
            </div>

            {customer.outstandingBaaki > 0 ? (
              <button
                onClick={() => handleSettle(customer.outstandingBaaki)}
                disabled={isSettling}
                className="min-h-[56px] px-5 py-3 bg-emerald-500 hover:bg-emerald-600 text-white font-black rounded-xl border-2 border-[#111827] shadow-brutal-sm flex items-center gap-2 active:translate-y-0.5 disabled:opacity-50"
              >
                <CheckCircle2 className="w-5 h-5" />
                Settle Full ₹{customer.outstandingBaaki}
              </button>
            ) : (
              <span className="px-4 py-2 bg-emerald-100 text-emerald-800 font-extrabold rounded-lg border-2 border-[#111827]">
                All Clear ✓
              </span>
            )}
          </div>

          {customer.outstandingBaaki > 0 && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const parsed = parseFloat(settleAmount);
                if (parsed > 0) handleSettle(parsed);
              }}
              className="mt-3 flex gap-2"
            >
              <div className="relative flex-1">
                <IndianRupee className="w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
                <input
                  type="number"
                  min={1}
                  max={customer.outstandingBaaki}
                  value={settleAmount}
                  onChange={(e) => setSettleAmount(e.target.value)}
                  placeholder="Partial cash paid (₹)"
                  className="w-full min-h-[52px] pl-10 pr-3 bg-white border-2 border-[#111827] rounded-xl font-bold text-base focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>
              <button
                type="submit"
                disabled={isSettling || !settleAmount || parseFloat(settleAmount) <= 0}
                className="min-h-[52px] px-5 bg-[#111827] text-white font-extrabold rounded-xl border-2 border-[#111827] disabled:opacity-40"
              >
                Record Cash
              </button>
            </form>
          )}
        </div>

        {/* Customer Transaction History */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          <h3 className="text-sm font-black uppercase tracking-wider text-gray-700">
            Transaction History ({customerTxns.length})
          </h3>
          {customerTxns.map((txn) => (
            <div
              key={txn.transaction_id}
              className="bg-white border-2 border-[#111827] rounded-xl p-4 shadow-brutal-sm"
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-600">
                  <Clock className="w-3.5 h-3.5" />
                  {new Date(txn.timestamp).toLocaleString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
                <div className="flex gap-1.5">
                  {txn.cash_paid > 0 && (
                    <span className="px-2.5 py-0.5 text-xs font-extrabold bg-emerald-100 text-emerald-900 border border-[#111827] rounded-md">
                      Cash ₹{txn.cash_paid}
                    </span>
                  )}
                  {txn.remaining_credit > 0 && (
                    <span className="px-2.5 py-0.5 text-xs font-extrabold bg-red-100 text-red-900 border border-[#111827] rounded-md">
                      Baaki +₹{txn.remaining_credit}
                    </span>
                  )}
                </div>
              </div>
              <ul className="space-y-1 text-sm font-bold text-[#111827]">
                {txn.items.map((item) => (
                  <li key={item.id} className="flex justify-between">
                    <span>
                      {item.name}{' '}
                      <span className="text-gray-500 font-semibold">
                        ({item.qty} {item.unit})
                      </span>
                    </span>
                    <span>₹{item.line_total ?? 0}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
