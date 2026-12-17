import type { Malahfa, StoreBackupPayload, StoreSettings } from '../types';

const DB_NAME = 'khizanat_almalahif_db';
const DB_VERSION = 1;
const STORE_MALAHFAS = 'malahfas';
const STORE_KV = 'settings';
const SETTINGS_KEY = 'store_settings';

let dbPromise: Promise<IDBDatabase | null> | null = null;
let memoryMalahfas: Malahfa[] | null = null;
let memorySettings: StoreSettings | null = null;

function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_MALAHFAS)) {
          db.createObjectStore(STORE_MALAHFAS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_KV)) {
          db.createObjectStore(STORE_KV);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  return dbPromise;
}

function runTx<T>(
  storeName: string,
  mode: IDBTransactionMode,
  executor: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T | null> {
  return openDatabase().then((db) => {
    if (!db) return null;
    return new Promise<T | null>((resolve) => {
      try {
        const tx = db.transaction(storeName, mode);
        const store = tx.objectStore(storeName);
        const req = executor(store);
        req.onsuccess = () => resolve(req.result ?? null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  });
}

export async function loadSettings(): Promise<StoreSettings | null> {
  const stored = await runTx<StoreSettings>(STORE_KV, 'readonly', (s) => s.get(SETTINGS_KEY));
  if (stored) {
    memorySettings = stored;
    return stored;
  }
  return memorySettings;
}

export async function saveSettings(settings: StoreSettings): Promise<boolean> {
  memorySettings = settings;
  const db = await openDatabase();
  if (!db) return true;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_KV, 'readwrite');
      tx.objectStore(STORE_KV).put(settings, SETTINGS_KEY);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function loadMalahfas(): Promise<Malahfa[]> {
  const rows = await runTx<Malahfa[]>(STORE_MALAHFAS, 'readonly', (s) => s.getAll());
  if (rows && Array.isArray(rows) && rows.length > 0) {
    memoryMalahfas = rows;
    return rows.sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
  }
  return memoryMalahfas ? [...memoryMalahfas] : [];
}

export async function saveAllMalahfas(items: Malahfa[]): Promise<boolean> {
  memoryMalahfas = [...items];
  const db = await openDatabase();
  if (!db) return true;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_MALAHFAS, 'readwrite');
      const store = tx.objectStore(STORE_MALAHFAS);
      store.clear();
      for (const item of items) {
        store.put(item);
      }
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function upsertMalahfa(item: Malahfa): Promise<boolean> {
  if (memoryMalahfas) {
    const idx = memoryMalahfas.findIndex((m) => m.id === item.id);
    if (idx >= 0) memoryMalahfas[idx] = item;
    else memoryMalahfas.push(item);
  }
  const db = await openDatabase();
  if (!db) return true;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_MALAHFAS, 'readwrite');
      tx.objectStore(STORE_MALAHFAS).put(item);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function deleteMalahfa(id: string): Promise<boolean> {
  if (memoryMalahfas) {
    memoryMalahfas = memoryMalahfas.filter((m) => m.id !== id);
  }
  const db = await openDatabase();
  if (!db) return true;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_MALAHFAS, 'readwrite');
      tx.objectStore(STORE_MALAHFAS).delete(id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export function createBackupJson(settings: StoreSettings, malahfas: Malahfa[]): string {
  const payload: StoreBackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    settings,
    malahfas,
  };
  return JSON.stringify(payload, null, 2);
}
