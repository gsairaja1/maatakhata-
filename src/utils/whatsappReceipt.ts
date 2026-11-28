import { Transaction } from '../types/ledger';

export function buildWhatsAppReceiptText(
  txn: Transaction,
  updatedTotalBaaki: number
): string {
  const dateStr = new Date(txn.timestamp).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

  if (txn.type === 'SETTLEMENT') {
    return [
      `*మాటఖాతా (MaataKhata) — రసీదు / Receipt*`,
      `Customer: *${txn.customer_name}*`,
      `Date: ${dateStr}`,
      `----------------------------`,
      `Baaki Paid (నగదు జమ): *₹${txn.cash_paid}*`,
      `Updated Total Baaki (మిగిలిన బాకీ): *₹${updatedTotalBaaki}*`,
      `----------------------------`,
      `ధన్యవాదాలు! Thank you for shopping with us.`,
    ].join('\n');
  }

  const itemLines = txn.items.map(
    (item, i) =>
      `${i + 1}. ${item.name} (${item.qty} ${item.unit}) — ₹${item.line_total ?? 0}`
  );

  return [
    `*మాటఖాతా (MaataKhata) — కిరాణా బిల్ / Kirana Bill*`,
    `Customer: *${txn.customer_name}*`,
    `Date: ${dateStr}`,
    `----------------------------`,
    ...itemLines,
    `----------------------------`,
    `Total Bill (మొత్తం బిల్): *₹${txn.total_bill}*`,
    `Cash Paid (నగదు): ₹${txn.cash_paid}`,
    `This Bill Baaki (ఈ బిల్ బాకీ): ₹${txn.remaining_credit}`,
    `*Updated Total Baaki (మొత్తం బాకీ): ₹${updatedTotalBaaki}*`,
    `----------------------------`,
    `ధన్యవాదాలు!`,
  ].join('\n');
}

export function buildWhatsAppUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
