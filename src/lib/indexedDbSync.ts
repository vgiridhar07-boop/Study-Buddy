// Bi-Directional IndexedDB Offline Sync & Local Cache Layer
// Hydrates UI instantly on page load and reconciles with PostgreSQL backend

const DB_NAME = 'SmartEduLocalCacheDB';
const DB_VERSION = 2;

export interface SyncRecord<T = any> {
  id: string;
  payload: T;
  syncStatus: 'SYNCED' | 'PENDING_UPLOAD';
  updatedAt: string;
}

class IndexedDbSyncManager {
  private dbPromise: Promise<IDBDatabase> | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      this.initDB();
      window.addEventListener('online', () => {
        console.log('[IndexedDB] Network online detected. Triggering background reconciliation...');
        this.syncPendingMutations();
      });
    }
  }

  private initDB(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;

    this.dbPromise = new Promise((resolve, reject) => {
      if (typeof window === 'undefined' || !window.indexedDB) {
        return reject(new Error('IndexedDB not supported in current environment'));
      }

      const request = window.indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event: IDBVersionChangeEvent) => {
        const db = (event.target as IDBOpenDBRequest).result;

        const stores = ['profile', 'vault_notes', 'vault_photos', 'ai_memory', 'weekly_schedules'];
        stores.forEach((storeName) => {
          if (!db.objectStoreNames.contains(storeName)) {
            db.createObjectStore(storeName, { keyPath: 'id' });
          }
        });
      };

      request.onsuccess = () => {
        resolve(request.result);
      };

      request.onerror = () => {
        reject(request.error);
      };
    });

    return this.dbPromise;
  }

  public async setItem<T>(storeName: string, id: string, payload: T, pendingSync = false): Promise<void> {
    try {
      const db = await this.initDB();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        const record: SyncRecord<T> = {
          id,
          payload,
          syncStatus: pendingSync ? 'PENDING_UPLOAD' : 'SYNCED',
          updatedAt: new Date().toISOString(),
        };

        const req = store.put(record);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch (err) {
      console.warn(`[IndexedDB] Could not setItem in ${storeName}:`, err);
    }
  }

  public async getItem<T>(storeName: string, id: string): Promise<T | null> {
    try {
      const db = await this.initDB();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readonly');
        const store = tx.objectStore(storeName);
        const req = store.get(id);

        req.onsuccess = () => {
          const res = req.result as SyncRecord<T> | undefined;
          resolve(res ? res.payload : null);
        };
        req.onerror = () => reject(req.error);
      });
    } catch (err) {
      return null;
    }
  }

  public async getAll<T>(storeName: string): Promise<T[]> {
    try {
      const db = await this.initDB();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readonly');
        const store = tx.objectStore(storeName);
        const req = store.getAll();

        req.onsuccess = () => {
          const records = (req.result || []) as SyncRecord<T>[];
          resolve(records.map((r) => r.payload));
        };
        req.onerror = () => reject(req.error);
      });
    } catch (err) {
      return [];
    }
  }

  public async syncPendingMutations(): Promise<void> {
    if (typeof window === 'undefined' || !navigator.onLine) return;

    try {
      const db = await this.initDB();
      const tx = db.transaction('vault_notes', 'readwrite');
      const store = tx.objectStore('vault_notes');
      const req = store.getAll();

      req.onsuccess = async () => {
        const records = (req.result || []) as SyncRecord<any>[];
        const pending = records.filter((r) => r.syncStatus === 'PENDING_UPLOAD');

        for (const item of pending) {
          try {
            const res = await fetch('/api/vault', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(item.payload),
            });
            if (res.ok) {
              item.syncStatus = 'SYNCED';
              store.put(item);
            }
          } catch (syncErr) {
            console.warn('[IndexedDB] Sync failed for item:', item.id, syncErr);
          }
        }
      };
    } catch (err) {
      console.warn('[IndexedDB] syncPendingMutations error:', err);
    }
  }

  public async clearAll(): Promise<void> {
    try {
      const db = await this.initDB();
      const stores = ['profile', 'vault_notes', 'vault_photos', 'ai_memory', 'weekly_schedules'];
      stores.forEach((storeName) => {
        if (db.objectStoreNames.contains(storeName)) {
          const tx = db.transaction(storeName, 'readwrite');
          tx.objectStore(storeName).clear();
        }
      });
    } catch (err) {
      console.warn('[IndexedDB] Could not clear cache:', err);
    }
  }
}

export const localCacheSync = new IndexedDbSyncManager();
