import { Customer, Transaction } from '../types/ledger';

const DB_NAME = 'MaataKhataDB';
const DB_VERSION = 1;
const CUSTOMERS_STORE = 'customers';
const TRANSACTIONS_STORE = 'transactions';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(CUSTOMERS_STORE)) {
        const customerStore = db.createObjectStore(CUSTOMERS_STORE, { keyPath: 'id' });
        customerStore.createIndex('name', 'name', { unique: false });
      }
      if (!db.objectStoreNames.contains(TRANSACTIONS_STORE)) {
        const txnStore = db.createObjectStore(TRANSACTIONS_STORE, { keyPath: 'transaction_id' });
        txnStore.createIndex('customer_id', 'customer_id', { unique: false });
        txnStore.createIndex('timestamp', 'timestamp', { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
  });
}

function getAllFromStore<T>(db: IDBDatabase, storeName: string): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as T[]) || []);
    req.onerror = () => reject(req.error);
  });
}

function createSeedData(): { customers: Customer[]; transactions: Transaction[] } {
  const now = Date.now();
  const minsAgo = (m: number) => new Date(now - m * 60_000).toISOString();

  const customers: Customer[] = [
    {
      id: 'cust-ramesh',
      name: 'Ramesh',
      phone: '9848011223',
      outstandingBaaki: 420,
      lastUpdated: minsAgo(35),
      totalTransactions: 2,
    },
    {
      id: 'cust-lakshmi',
      name: 'Lakshmi',
      phone: '9849022334',
      outstandingBaaki: 285,
      lastUpdated: minsAgo(90),
      totalTransactions: 2,
    },
    {
      id: 'cust-srinivas',
      name: 'Srinivas',
      phone: '9989033445',
      outstandingBaaki: 0,
      lastUpdated: minsAgo(160),
      totalTransactions: 1,
    },
    {
      id: 'cust-anitha',
      name: 'Anitha',
      phone: '9701044556',
      outstandingBaaki: 190,
      lastUpdated: minsAgo(240),
      totalTransactions: 1,
    },
  ];

  const transactions: Transaction[] = [
    {
      transaction_id: 'txn-seed-1',
      customer_id: 'cust-ramesh',
      customer_name: 'Ramesh',
      type: 'SALE',
      items: [
        { id: 'item-1', name: 'Rice', qty: 5, unit: 'kg', line_total: 300 },
        { id: 'item-2', name: 'Toor Dal', qty: 1, unit: 'kg', line_total: 160 },
        { id: 'item-3', name: 'Colgate', qty: 1, unit: 'pcs', line_total: 60 },
      ],
      total_bill: 520,
      cash_paid: 100,
      remaining_credit: 420,
      timestamp: minsAgo(35),
      raw_transcript: 'Ramesh khaatalo 5 kilola biyyam 300, kilo kandi pappu 160, oka Colgate 60. 100 cash ichaaru.',
    },
    {
      transaction_id: 'txn-seed-2',
      customer_id: 'cust-lakshmi',
      customer_name: 'Lakshmi',
      type: 'SALE',
      items: [
        { id: 'item-4', name: 'Cooking Oil', qty: 1, unit: 'ltr', line_total: 155 },
        { id: 'item-5', name: 'Sugar', qty: 2, unit: 'kg', line_total: 90 },
        { id: 'item-6', name: 'Tea Powder', qty: 1, unit: 'pkt', line_total: 90 },
      ],
      total_bill: 335,
      cash_paid: 50,
      remaining_credit: 285,
      timestamp: minsAgo(90),
      raw_transcript: 'Lakshmi khaatalo litre noone 155, 2 kg panchadara 90, tea podi 90. 50 nagadu.',
    },
    {
      transaction_id: 'txn-seed-3',
      customer_id: 'cust-srinivas',
      customer_name: 'Srinivas',
      type: 'SALE',
      items: [
        { id: 'item-7', name: 'Milk', qty: 2, unit: 'ltr', line_total: 120 },
        { id: 'item-8', name: 'Parle-G', qty: 4, unit: 'pkt', line_total: 40 },
        { id: 'item-9', name: 'Tata Salt', qty: 1, unit: 'pkt', line_total: 28 },
      ],
      total_bill: 188,
      cash_paid: 188,
      remaining_credit: 0,
      timestamp: minsAgo(160),
      raw_transcript: 'Srinivas 2 litre paalu 120, 4 Parle-G 40, Tata Salt 28. Full cash ichaaru.',
    },
    {
      transaction_id: 'txn-seed-4',
      customer_id: 'cust-anitha',
      customer_name: 'Anitha',
      type: 'SALE',
      items: [
        { id: 'item-10', name: 'Toor Dal', qty: 1, unit: 'kg', line_total: 155 },
        { id: 'item-11', name: 'Good Day', qty: 2, unit: 'pkt', line_total: 40 },
        { id: 'item-12', name: 'Maggi', qty: 3, unit: 'pkt', line_total: 45 },
      ],
      total_bill: 240,
      cash_paid: 50,
      remaining_credit: 190,
      timestamp: minsAgo(240),
      raw_transcript: 'Anitha khaatalo kilo pappu 155, 2 Good Day 40, 3 Maggi 45. 50 cash.',
    },
  ];

  return { customers, transactions };
}

export async function initializeAndLoadLedger(): Promise<{
  customers: Customer[];
  transactions: Transaction[];
}> {
  const db = await openDatabase();
  const existingCustomers = await getAllFromStore<Customer>(db, CUSTOMERS_STORE);
  const existingTxns = await getAllFromStore<Transaction>(db, TRANSACTIONS_STORE);

  if (existingCustomers.length === 0 && existingTxns.length === 0) {
    const seed = createSeedData();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([CUSTOMERS_STORE, TRANSACTIONS_STORE], 'readwrite');
      const cStore = tx.objectStore(CUSTOMERS_STORE);
      const tStore = tx.objectStore(TRANSACTIONS_STORE);
      seed.customers.forEach((c) => cStore.put(c));
      seed.transactions.forEach((t) => tStore.put(t));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return {
      customers: sortCustomers(seed.customers),
      transactions: sortTransactions(seed.transactions),
    };
  }

  db.close();
  return {
    customers: sortCustomers(existingCustomers),
    transactions: sortTransactions(existingTxns),
  };
}

export async function addTransaction(txn: Transaction): Promise<{
  customers: Customer[];
  transactions: Transaction[];
  updatedCustomer: Customer;
}> {
  const db = await openDatabase();

  const updatedCustomer = await new Promise<Customer>((resolve, reject) => {
    const tx = db.transaction([CUSTOMERS_STORE, TRANSACTIONS_STORE], 'readwrite');
    const cStore = tx.objectStore(CUSTOMERS_STORE);
    const tStore = tx.objectStore(TRANSACTIONS_STORE);

    const dupCheck = tStore.get(txn.transaction_id);
    dupCheck.onsuccess = () => {
      if (dupCheck.result) {
        reject(new Error(`Duplicate transaction_id: ${txn.transaction_id}`));
        return;
      }

      const cAllReq = cStore.getAll();
      cAllReq.onsuccess = () => {
        const allCustomers = (cAllReq.result as Customer[]) || [];
        const normalizedTarget = txn.customer_name.trim().toLowerCase();
        const existing = allCustomers.find(
          (c) =>
            c.id === txn.customer_id ||
            c.name.trim().toLowerCase() === normalizedTarget
        );

        const customerId = existing ? existing.id : txn.customer_id;
        const finalTxn: Transaction = {
          ...txn,
          customer_id: customerId,
          customer_name: existing ? existing.name : txn.customer_name.trim(),
        };

        const updated: Customer = existing
          ? {
              ...existing,
              outstandingBaaki: Math.max(
                0,
                existing.outstandingBaaki + finalTxn.remaining_credit
              ),
              lastUpdated: finalTxn.timestamp,
              totalTransactions: existing.totalTransactions + 1,
            }
          : {
              id: customerId,
              name: finalTxn.customer_name,
              outstandingBaaki: Math.max(0, finalTxn.remaining_credit),
              lastUpdated: finalTxn.timestamp,
              totalTransactions: 1,
            };

        tStore.put(finalTxn);
        cStore.put(updated);

        tx.oncomplete = () => resolve(updated);
      };
    };

    tx.onerror = () => reject(tx.error ?? new Error('Failed to save transaction'));
  });

  const customers = await getAllFromStore<Customer>(db, CUSTOMERS_STORE);
  const transactions = await getAllFromStore<Transaction>(db, TRANSACTIONS_STORE);
  db.close();

  return {
    customers: sortCustomers(customers),
    transactions: sortTransactions(transactions),
    updatedCustomer,
  };
}

export async function settleCustomerBaaki(
  customerId: string,
  amountPaid: number
): Promise<{
  customers: Customer[];
  transactions: Transaction[];
  updatedCustomer: Customer;
  settlementTxn: Transaction;
}> {
  if (amountPaid <= 0) {
    throw new Error('Settlement amount must be greater than zero');
  }

  const db = await openDatabase();
  const timestamp = new Date().toISOString();
  const txnId = `txn-settle-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  const result = await new Promise<{
    updatedCustomer: Customer;
    settlementTxn: Transaction;
  }>((resolve, reject) => {
    const tx = db.transaction([CUSTOMERS_STORE, TRANSACTIONS_STORE], 'readwrite');
    const cStore = tx.objectStore(CUSTOMERS_STORE);
    const tStore = tx.objectStore(TRANSACTIONS_STORE);

    const cReq = cStore.get(customerId);
    cReq.onsuccess = () => {
      const existing = cReq.result as Customer | undefined;
      if (!existing) {
        reject(new Error('Customer not found'));
        return;
      }

      const appliedAmount = Math.min(existing.outstandingBaaki, amountPaid);
      const updatedCustomer: Customer = {
        ...existing,
        outstandingBaaki: Math.max(0, existing.outstandingBaaki - appliedAmount),
        lastUpdated: timestamp,
        totalTransactions: existing.totalTransactions + 1,
      };

      const settlementTxn: Transaction = {
        transaction_id: txnId,
        customer_id: existing.id,
        customer_name: existing.name,
        type: 'SETTLEMENT',
        items: [
          {
            id: `settle-item-${Date.now()}`,
            name: 'Baaki Settlement (Cash)',
            qty: 1,
            unit: 'payment',
            line_total: appliedAmount,
          },
        ],
        total_bill: 0,
        cash_paid: appliedAmount,
        remaining_credit: 0,
        timestamp,
        raw_transcript: `${existing.name} baaki settlement ₹${appliedAmount} nagadu`,
      };

      cStore.put(updatedCustomer);
      tStore.put(settlementTxn);

      tx.oncomplete = () => resolve({ updatedCustomer, settlementTxn });
    };

    tx.onerror = () => reject(tx.error ?? new Error('Failed to settle baaki'));
  });

  const customers = await getAllFromStore<Customer>(db, CUSTOMERS_STORE);
  const transactions = await getAllFromStore<Transaction>(db, TRANSACTIONS_STORE);
  db.close();

  return {
    customers: sortCustomers(customers),
    transactions: sortTransactions(transactions),
    updatedCustomer: result.updatedCustomer,
    settlementTxn: result.settlementTxn,
  };
}

export async function resetDemoData(): Promise<{
  customers: Customer[];
  transactions: Transaction[];
}> {
  const db = await openDatabase();
  const seed = createSeedData();

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([CUSTOMERS_STORE, TRANSACTIONS_STORE], 'readwrite');
    const cStore = tx.objectStore(CUSTOMERS_STORE);
    const tStore = tx.objectStore(TRANSACTIONS_STORE);
    cStore.clear();
    tStore.clear();
    seed.customers.forEach((c) => cStore.put(c));
    seed.transactions.forEach((t) => tStore.put(t));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  db.close();
  return {
    customers: sortCustomers(seed.customers),
    transactions: sortTransactions(seed.transactions),
  };
}

function sortCustomers(list: Customer[]): Customer[] {
  return [...list].sort((a, b) => {
    if (b.outstandingBaaki !== a.outstandingBaaki) {
      return b.outstandingBaaki - a.outstandingBaaki;
    }
    return new Date(b.lastUpdated).getTime() - new Date(a.lastUpdated).getTime();
  });
}

function sortTransactions(list: Transaction[]): Transaction[] {
  return [...list].sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );
}
