// IndexedDB feature probe (ADR-002 §1, NFR-008). Firestore's persistent cache needs a working IndexedDB, which is
// missing in some private modes, locked-down WebViews and old iOS. We open a throwaway database, write one value,
// then delete it. Pure apart from the injected factory, so it is unit-testable. Never rejects.

export const PROBE_DB_NAME = "5edma-probe";
export const PROBE_STORE = "probe";

export function probeIndexedDb(factory: IDBFactory | null | undefined, timeoutMs = 3000): Promise<boolean> {
  if (!factory) return Promise.resolve(false);

  return new Promise<boolean>((resolve) => {
    let done = false;

    const finish = (ok: boolean): void => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve(ok);
    };
    const timer = setTimeout(() => finish(false), timeoutMs);

    try {
      const request = factory.open(PROBE_DB_NAME, 1);
      request.onupgradeneeded = () => {
        try {
          request.result.createObjectStore(PROBE_STORE);
        } catch {
          finish(false);
        }
      };
      request.onerror = () => finish(false);
      request.onblocked = () => finish(false);
      request.onsuccess = () => {
        const db = request.result;
        const close = (): void => {
          try {
            db.close();
          } catch {
            // already closed
          }
        };
        try {
          const tx = db.transaction(PROBE_STORE, "readwrite");
          tx.objectStore(PROBE_STORE).put(1, "k");
          tx.oncomplete = () => {
            close();
            try {
              factory.deleteDatabase(PROBE_DB_NAME);
            } catch {
              // a leftover empty database is harmless
            }
            finish(true);
          };
          tx.onerror = () => {
            close();
            finish(false);
          };
          tx.onabort = () => {
            close();
            finish(false);
          };
        } catch {
          close();
          finish(false);
        }
      };
    } catch {
      finish(false);
    }
  });
}
