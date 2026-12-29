"use client";

const DB_NAME = "basundi_tea_cafe_offline";
const DB_VERSION = 1;
const STORE_PRODUCTS = "cached_products";
const STORE_PENDING_ORDERS = "pending_orders";

export interface OfflineOrderPayload {
  idempotency_key: string;
  created_at: string;
  payload: Record<string, unknown>;
  display_total: number;
  item_count: number;
  sync_status: "PENDING" | "FAILED";
  last_error?: string;
}

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB not available"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PRODUCTS)) {
        db.createObjectStore(STORE_PRODUCTS, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_PENDING_ORDERS)) {
        db.createObjectStore(STORE_PENDING_ORDERS, { keyPath: "idempotency_key" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function cacheProductsOffline(products: unknown[]): Promise<void> {
  try {
    const db = await openOfflineDb();
    const tx = db.transaction(STORE_PRODUCTS, "readwrite");
    const store = tx.objectStore(STORE_PRODUCTS);
    store.clear();
    for (const p of products) {
      store.put(p);
    }
  } catch {
    // ignore storage quota errors gracefully
  }
}

export async function getCachedProductsOffline<T>(): Promise<T[]> {
  try {
    const db = await openOfflineDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PRODUCTS, "readonly");
      const req = tx.objectStore(STORE_PRODUCTS).getAll();
      req.onsuccess = () => resolve((req.result as T[]) || []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function queueOfflineOrder(order: OfflineOrderPayload): Promise<void> {
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PENDING_ORDERS, "readwrite");
    tx.objectStore(STORE_PENDING_ORDERS).put(order);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getPendingOfflineOrders(): Promise<OfflineOrderPayload[]> {
  try {
    const db = await openOfflineDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PENDING_ORDERS, "readonly");
      const req = tx.objectStore(STORE_PENDING_ORDERS).getAll();
      req.onsuccess = () => resolve((req.result as OfflineOrderPayload[]) || []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function removeOfflineOrder(idempotencyKey: string): Promise<void> {
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PENDING_ORDERS, "readwrite");
    tx.objectStore(STORE_PENDING_ORDERS).delete(idempotencyKey);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
