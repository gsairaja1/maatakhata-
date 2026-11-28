import React, { useState } from 'react';
import {
  Mic,
  MicOff,
  X,
  Pencil,
  Check,
  Volume2,
  AlertTriangle,
  Send,
  Share2,
  Copy,
  Plus,
  Trash2,
} from 'lucide-react';
import { DraftReceipt, LineItem, Transaction } from '../types/ledger';
import { VoiceEngineState } from '../hooks/useVoiceEngine';
import { enforceReceiptMath } from '../utils/nluParser';
import { buildWhatsAppReceiptText, buildWhatsAppUrl } from '../utils/whatsappReceipt';

interface VoiceReceiptDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  voice: VoiceEngineState;
  draft: DraftReceipt | null;
  onUpdateDraft: (updated: DraftReceipt) => void;
  onProcessUtterance: (text: string) => void;
  onSaveTransaction: () => Promise<void>;
  savedReceipt: { txn: Transaction; updatedTotalBaaki: number } | null;
  onClearSavedReceipt: () => void;
}

const DEMO_CHIPS = [
  {
    id: 'full-entry',
    label: 'Full Telugu Entry (Ramesh ₹165)',
    utterance:
      'Ramesh khaatalo rendunnara kilola biyyam 150 rupaayalu, oka Maggi 15 rupaayalu raayandi. 50 rupaayalu nagadu ichaaru, migathaadi baaki pettandi.',
  },
  {
    id: 'correct-cash',
    label: 'Correct Cash (₹50 -> ₹100)',
    utterance: 'Kaadu, 50 kaadu 100 ichaaru',
  },
  {
    id: 'missing-price',
    label: 'Missing Price (Lakshmi Surf Excel)',
    utterance: 'Lakshmi khaatalo Surf Excel raayandi',
  },
  {
    id: 'noise-error',
    label: 'Test Noise Error',
    utterance: '__NOISE_ERROR__',
  },
];

export const VoiceReceiptDrawer: React.FC<VoiceReceiptDrawerProps> = ({
  isOpen,
  onClose,
  voice,
  draft,
  onUpdateDraft,
  onProcessUtterance,
  onSaveTransaction,
  savedReceipt,
  onClearSavedReceipt,
}) => {
  const [typedInput, setTypedInput] = useState('');
  const [editingField, setEditingField] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  if (!isOpen) return null;

  const handleTextSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!typedInput.trim()) return;
    onProcessUtterance(typedInput.trim());
    setTypedInput('');
  };

  const handleChipClick = (utterance: string) => {
    if (utterance === '__NOISE_ERROR__') {
      voice.triggerNoiseError();
      return;
    }
    setTypedInput('');
    onProcessUtterance(utterance);
  };

  const handleSave = async () => {
    if (!draft || draft.status !== 'READY_TO_SAVE' || isSaving) return;
    setIsSaving(true);
    try {
      await onSaveTransaction();
    } finally {
      setIsSaving(false);
    }
  };

  const updateCustomerName = (name: string) => {
    if (!draft) return;
    onUpdateDraft({ ...draft, customerName: name });
  };

  const updateItemField = (index: number, patch: Partial<LineItem>) => {
    if (!draft) return;
    const nextItems = draft.items.map((it, idx) => (idx === index ? { ...it, ...patch } : it));
    const hasMissing = nextItems.some((it) => it.line_total === null || it.line_total <= 0);
    const math = enforceReceiptMath(nextItems, draft.cash_paid);
    onUpdateDraft({
      ...draft,
      items: nextItems,
      ...math,
      status: hasMissing ? 'NEEDS_CLARIFICATION' : 'READY_TO_SAVE',
      clarificationPrompt: hasMissing
        ? `${nextItems.find((it) => !it.line_total)?.name} dhara entha?`
        : undefined,
    });
  };

  const addBlankItem = () => {
    const baseItems = draft?.items ?? [];
    const nextItems: LineItem[] = [
      ...baseItems,
      {
        id: `manual-${Date.now()}`,
        name: 'Item',
        qty: 1,
        unit: 'pcs',
        line_total: 0,
      },
    ];
    const math = enforceReceiptMath(nextItems, draft?.cash_paid ?? 0);
    onUpdateDraft({
      customerName: draft?.customerName || 'Walk-in Customer',
      items: nextItems,
      ...math,
      status: 'NEEDS_CLARIFICATION',
      clarificationPrompt: 'Item dhara entha?',
      rawTranscript: draft?.rawTranscript || 'Manual entry',
    });
  };

  const removeItem = (index: number) => {
    if (!draft) return;
    const nextItems = draft.items.filter((_, idx) => idx !== index);
    const math = enforceReceiptMath(nextItems, draft.cash_paid);
    onUpdateDraft({
      ...draft,
      items: nextItems,
      ...math,
      status: nextItems.length === 0 ? 'EMPTY' : 'READY_TO_SAVE',
    });
  };

  const updateCashPaid = (cash: number) => {
    if (!draft) return;
    const math = enforceReceiptMath(draft.items, cash);
    onUpdateDraft({
      ...draft,
      ...math,
    });
  };

  const editHighlightClass = voice.manualFallbackUnlocked
    ? 'ring-4 ring-amber-400 bg-amber-200 animate-pulse'
    : 'bg-amber-100 hover:bg-amber-200';

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 p-0 sm:p-4">
      <div className="w-full max-w-2xl max-h-[94vh] flex flex-col bg-[#F4F4F5] border-2 border-[#111827] rounded-t-2xl sm:rounded-2xl shadow-brutal-lg overflow-hidden">
        {/* Top Bar */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#111827] text-white">
          <div className="flex items-center gap-2.5">
            <span className="w-3 h-3 rounded-full bg-emerald-400 animate-pulse" />
            <h2 className="text-lg font-black tracking-tight">
              మాట్లాడి బిల్ రాయండి • Voice Billing
            </h2>
          </div>
          <button
            onClick={() => {
              voice.stopListening();
              onClearSavedReceipt();
              onClose();
            }}
            aria-label="Close voice drawer"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center bg-white text-[#111827] rounded-xl border-2 border-[#111827] font-black"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Post-Save WhatsApp Receipt Card */}
          {savedReceipt ? (
            <div className="bg-white border-2 border-[#111827] rounded-2xl p-5 shadow-brutal space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-emerald-500 border-2 border-[#111827] flex items-center justify-center text-white">
                  <Check className="w-7 h-7 stroke-[3]" />
                </div>
                <div>
                  <p className="text-xs font-extrabold uppercase text-emerald-700">
                    ఖాతాలో సేవ్ అయింది • Saved to Khata
                  </p>
                  <h3 className="text-xl font-black text-[#111827]">
                    {savedReceipt.txn.customer_name} — ₹{savedReceipt.txn.total_bill}
                  </h3>
                </div>
              </div>

              <pre className="p-3.5 bg-[#F4F4F5] border-2 border-[#111827] rounded-xl text-xs sm:text-sm font-semibold whitespace-pre-wrap text-[#111827]">
                {buildWhatsAppReceiptText(savedReceipt.txn, savedReceipt.updatedTotalBaaki)}
              </pre>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <a
                  href={buildWhatsAppUrl(
                    buildWhatsAppReceiptText(savedReceipt.txn, savedReceipt.updatedTotalBaaki)
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[56px] px-5 py-3 bg-[#25D366] hover:bg-[#20bd5a] text-[#111827] font-black rounded-xl border-2 border-[#111827] shadow-brutal-sm flex items-center justify-center gap-2"
                >
                  <Share2 className="w-5 h-5" />
                  Share on WhatsApp
                </a>
                <button
                  onClick={async () => {
                    const text = buildWhatsAppReceiptText(
                      savedReceipt.txn,
                      savedReceipt.updatedTotalBaaki
                    );
                    await navigator.clipboard.writeText(text);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  }}
                  className="min-h-[56px] px-5 py-3 bg-white hover:bg-gray-100 text-[#111827] font-black rounded-xl border-2 border-[#111827] shadow-brutal-sm flex items-center justify-center gap-2"
                >
                  <Copy className="w-5 h-5" />
                  {copied ? 'Copied ✓' : 'Copy Text'}
                </button>
              </div>

              <button
                onClick={() => {
                  onClearSavedReceipt();
                }}
                className="w-full min-h-[52px] bg-amber-300 hover:bg-amber-400 text-[#111827] font-black rounded-xl border-2 border-[#111827] shadow-brutal-sm"
              >
                + New Voice Entry
              </button>
            </div>
          ) : (
            <>
              {/* TTS Subtitle Banner */}
              {voice.ttsSubtitle && (
                <div className="flex items-start gap-3 p-3.5 bg-sky-100 border-2 border-[#111827] rounded-xl shadow-brutal-sm">
                  <Volume2 className="w-6 h-6 text-sky-800 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[11px] font-extrabold uppercase text-sky-900">
                      MaataKhata Voice Readback
                    </p>
                    <p className="text-sm font-black text-[#111827]">{voice.ttsSubtitle}</p>
                  </div>
                </div>
              )}

              {/* Red Mic Error Banner */}
              {voice.errorMessage && (
                <div className="flex items-start gap-3 p-3.5 bg-red-100 border-2 border-red-700 rounded-xl shadow-brutal-sm">
                  <AlertTriangle className="w-6 h-6 text-red-700 shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="text-sm font-black text-red-900">{voice.errorMessage}</p>
                    {voice.manualFallbackUnlocked && (
                      <p className="text-xs font-extrabold text-red-800 mt-1">
                        2 voice attempts failed — Oversized Pencil Edit buttons are now unlocked below!
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Mic + Waveform Visualizer */}
              <div className="bg-white border-2 border-[#111827] rounded-2xl p-4 shadow-brutal-sm">
                <div className="flex items-center gap-4">
                  <button
                    onClick={() => {
                      if (voice.isListening) {
                        voice.stopListening();
                      } else {
                        voice.startListening((finalText) => {
                          onProcessUtterance(finalText);
                        });
                      }
                    }}
                    className={`min-h-[64px] min-w-[64px] rounded-2xl border-2 border-[#111827] shadow-brutal-sm flex items-center justify-center transition-colors ${
                      voice.isListening
                        ? 'bg-red-500 text-white animate-pulse'
                        : 'bg-amber-300 hover:bg-amber-400 text-[#111827]'
                    }`}
                    aria-label={voice.isListening ? 'Stop listening' : 'Start listening'}
                  >
                    {voice.isListening ? <MicOff className="w-8 h-8" /> : <Mic className="w-8 h-8" />}
                  </button>

                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-black uppercase tracking-wider text-gray-700">
                        {voice.isListening
                          ? 'Listening... మాట్లాడండి'
                          : 'Tap Mic, Type, or Use Demo Chips'}
                      </span>
                      {voice.errorCount > 0 && (
                        <span className="text-xs font-bold text-red-700">
                          Errors: {voice.errorCount}/2
                        </span>
                      )}
                    </div>

                    {/* Waveform Bars */}
                    <div className="h-9 flex items-center gap-1.5 px-3 bg-[#F4F4F5] border-2 border-[#111827] rounded-xl overflow-hidden">
                      {Array.from({ length: 18 }).map((_, idx) => (
                        <span
                          key={idx}
                          className={`flex-1 rounded-full bg-[#111827] transition-all ${
                            voice.isListening ? 'waveform-bar h-6' : 'h-1.5 opacity-30'
                          }`}
                          style={
                            voice.isListening
                              ? { animationDelay: `${(idx % 6) * 110}ms` }
                              : undefined
                          }
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {voice.interimTranscript && (
                  <p className="mt-2.5 text-sm font-bold text-amber-900 bg-amber-100 px-3 py-1.5 rounded-lg border border-[#111827]">
                    “{voice.interimTranscript}”
                  </p>
                )}

                {/* Editable Transcript / Type Input */}
                <form onSubmit={handleTextSubmit} className="mt-3 flex gap-2">
                  <input
                    type="text"
                    value={typedInput}
                    onChange={(e) => setTypedInput(e.target.value)}
                    placeholder="Type Telugu/English (e.g. Ramesh khaatalo 2 kg biyyam 120)..."
                    className="flex-1 min-h-[52px] px-3.5 bg-[#F4F4F5] border-2 border-[#111827] rounded-xl font-bold text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-400"
                  />
                  <button
                    type="submit"
                    className="min-h-[52px] min-w-[56px] px-4 bg-[#111827] text-white font-black rounded-xl border-2 border-[#111827] flex items-center justify-center"
                    aria-label="Send transcript"
                  >
                    <Send className="w-5 h-5" />
                  </button>
                </form>
              </div>

              {/* 4 One-Tap Demo Voice Simulation Chips */}
              <div>
                <p className="text-xs font-black uppercase tracking-wider text-gray-700 mb-2">
                  ⚡ One-Tap Demo Voice Simulator (No Mic Needed)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {DEMO_CHIPS.map((chip) => (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => handleChipClick(chip.utterance)}
                      className={`min-h-[48px] px-3.5 py-2 text-left text-xs sm:text-sm font-extrabold rounded-xl border-2 border-[#111827] shadow-brutal-sm active:translate-y-0.5 ${
                        chip.id === 'noise-error'
                          ? 'bg-red-100 hover:bg-red-200 text-red-950'
                          : 'bg-white hover:bg-amber-100 text-[#111827]'
                      }`}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Missing Price Clarification Banner */}
              {draft?.status === 'NEEDS_CLARIFICATION' && draft.clarificationPrompt && (
                <div className="p-4 bg-amber-200 border-2 border-[#111827] rounded-xl shadow-brutal-sm">
                  <p className="text-xs font-black uppercase text-amber-950">
                    ధర చెప్పండి • Missing Price Guardrail
                  </p>
                  <p className="text-lg font-black text-[#111827] mt-0.5">
                    {draft.clarificationPrompt}
                  </p>
                  <div className="mt-2 flex gap-2">
                    {[20, 35, 50, 100].map((quickPrice) => (
                      <button
                        key={quickPrice}
                        type="button"
                        onClick={() => onProcessUtterance(`${quickPrice} rupaayalu`)}
                        className="min-h-[44px] px-3.5 bg-white border-2 border-[#111827] rounded-lg font-black text-sm shadow-brutal-sm"
                      >
                        ₹{quickPrice}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Draft Receipt Card with Oversized Pencil Edit Icons */}
              {draft && draft.items.length > 0 && (
                <div className="bg-white border-2 border-[#111827] rounded-2xl p-4 sm:p-5 shadow-brutal space-y-4">
                  <div className="flex items-center justify-between gap-2 pb-3 border-b-2 border-dashed border-gray-300">
                    <div className="flex-1">
                      <span className="text-[11px] font-extrabold uppercase text-gray-500">
                        Customer (కస్టమర్)
                      </span>
                      {editingField === 'customer' ? (
                        <div className="flex gap-2 mt-1">
                          <input
                            type="text"
                            value={draft.customerName}
                            onChange={(e) => updateCustomerName(e.target.value)}
                            className="flex-1 min-h-[48px] px-3 border-2 border-[#111827] rounded-xl font-black text-lg"
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={() => setEditingField(null)}
                            className="min-h-[48px] min-w-[48px] bg-emerald-500 text-white border-2 border-[#111827] rounded-xl flex items-center justify-center"
                          >
                            <Check className="w-5 h-5" />
                          </button>
                        </div>
                      ) : (
                        <h3 className="text-2xl font-black text-[#111827]">
                          {draft.customerName || 'Walk-in Customer'}
                        </h3>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setEditingField(editingField === 'customer' ? null : 'customer')
                      }
                      aria-label="Edit customer name"
                      className={`min-h-[52px] min-w-[52px] flex items-center justify-center border-2 border-[#111827] rounded-xl shadow-brutal-sm ${editHighlightClass}`}
                    >
                      <Pencil className="w-6 h-6" />
                    </button>
                  </div>

                  {/* Line Items */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black uppercase text-gray-600">
                        Items ({draft.items.length})
                      </span>
                      <button
                        type="button"
                        onClick={addBlankItem}
                        className="text-xs font-black px-2.5 py-1 bg-[#F4F4F5] border-2 border-[#111827] rounded-lg flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add Item
                      </button>
                    </div>

                    {draft.items.map((item, idx) => {
                      const isEditingThis = editingField === `item-${idx}`;
                      return (
                        <div
                          key={item.id}
                          className="p-3 bg-[#F4F4F5] border-2 border-[#111827] rounded-xl"
                        >
                          {isEditingThis ? (
                            <div className="space-y-2">
                              <div className="grid grid-cols-3 gap-2">
                                <input
                                  type="text"
                                  value={item.name}
                                  onChange={(e) =>
                                    updateItemField(idx, { name: e.target.value })
                                  }
                                  placeholder="Item"
                                  className="col-span-2 min-h-[48px] px-3 bg-white border-2 border-[#111827] rounded-lg font-bold"
                                />
                                <input
                                  type="number"
                                  step="0.25"
                                  value={item.qty}
                                  onChange={(e) =>
                                    updateItemField(idx, {
                                      qty: parseFloat(e.target.value) || 0,
                                    })
                                  }
                                  placeholder="Qty"
                                  className="min-h-[48px] px-3 bg-white border-2 border-[#111827] rounded-lg font-bold"
                                />
                              </div>
                              <div className="flex gap-2">
                                <input
                                  type="text"
                                  value={item.unit}
                                  onChange={(e) =>
                                    updateItemField(idx, { unit: e.target.value })
                                  }
                                  placeholder="Unit"
                                  className="w-24 min-h-[48px] px-3 bg-white border-2 border-[#111827] rounded-lg font-bold"
                                />
                                <input
                                  type="number"
                                  value={item.line_total ?? ''}
                                  onChange={(e) =>
                                    updateItemField(idx, {
                                      line_total:
                                        e.target.value === ''
                                          ? null
                                          : parseFloat(e.target.value),
                                    })
                                  }
                                  placeholder="Price ₹"
                                  className="flex-1 min-h-[48px] px-3 bg-white border-2 border-[#111827] rounded-lg font-black"
                                />
                                <button
                                  type="button"
                                  onClick={() => removeItem(idx)}
                                  className="min-h-[48px] min-w-[48px] bg-red-100 text-red-700 border-2 border-[#111827] rounded-lg flex items-center justify-center"
                                  aria-label="Delete item"
                                >
                                  <Trash2 className="w-5 h-5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingField(null)}
                                  className="min-h-[48px] min-w-[48px] bg-emerald-500 text-white border-2 border-[#111827] rounded-lg flex items-center justify-center"
                                >
                                  <Check className="w-5 h-5" />
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center justify-between gap-3">
                              <div>
                                <p className="text-base font-black text-[#111827]">{item.name}</p>
                                <p className="text-xs font-bold text-gray-600">
                                  {item.qty} {item.unit}
                                </p>
                              </div>
                              <div className="flex items-center gap-2.5">
                                <span
                                  className={`text-lg font-black ${
                                    item.line_total === null ? 'text-red-600' : 'text-[#111827]'
                                  }`}
                                >
                                  {item.line_total === null ? '₹ ?' : `₹${item.line_total}`}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setEditingField(`item-${idx}`)}
                                  aria-label={`Edit ${item.name}`}
                                  className={`min-h-[48px] min-w-[48px] flex items-center justify-center border-2 border-[#111827] rounded-xl shadow-brutal-sm ${editHighlightClass}`}
                                >
                                  <Pencil className="w-5 h-5" />
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Math Summary */}
                  <div className="pt-3 border-t-2 border-dashed border-gray-300 space-y-2">
                    <div className="flex justify-between text-base font-extrabold">
                      <span>Total Bill (మొత్తం బిల్)</span>
                      <span>₹{draft.total_bill}</span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-base font-extrabold text-emerald-800">
                        Cash Paid (నగదు)
                      </span>
                      {editingField === 'cash' ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={0}
                            value={draft.cash_paid}
                            onChange={(e) => updateCashPaid(parseFloat(e.target.value) || 0)}
                            className="w-28 min-h-[48px] px-3 border-2 border-[#111827] rounded-xl font-black text-right"
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={() => setEditingField(null)}
                            className="min-h-[48px] min-w-[48px] bg-emerald-500 text-white border-2 border-[#111827] rounded-xl flex items-center justify-center"
                          >
                            <Check className="w-5 h-5" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <span className="text-lg font-black text-emerald-700">
                            ₹{draft.cash_paid}
                          </span>
                          <button
                            type="button"
                            onClick={() => setEditingField('cash')}
                            aria-label="Edit cash paid"
                            className={`min-h-[48px] min-w-[48px] flex items-center justify-center border-2 border-[#111827] rounded-xl shadow-brutal-sm ${editHighlightClass}`}
                          >
                            <Pencil className="w-5 h-5" />
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="flex justify-between items-center p-3 bg-red-50 border-2 border-[#111827] rounded-xl">
                      <span className="text-base font-black text-red-900">
                        Remaining Baaki (మిగిలిన బాకీ)
                      </span>
                      <span className="text-2xl font-black text-red-600">
                        ₹{draft.remaining_credit}
                      </span>
                    </div>
                  </div>

                  {/* Save Button */}
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={draft.status !== 'READY_TO_SAVE' || isSaving}
                    className="w-full min-h-[60px] px-6 py-3.5 bg-emerald-500 hover:bg-emerald-600 text-white text-lg font-black rounded-xl border-2 border-[#111827] shadow-brutal flex items-center justify-center gap-2 active:translate-y-0.5 disabled:opacity-40"
                  >
                    <Check className="w-6 h-6 stroke-[3]" />
                    {isSaving ? 'Saving...' : 'Avunu — Save Transaction'}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
