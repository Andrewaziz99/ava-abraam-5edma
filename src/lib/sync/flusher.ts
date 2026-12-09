// Runs "wait until the SDK has sent everything" one at a time (ADR-002 §2). Pure: the wait function is injected.
// Offline, `waitForPendingWrites()` stays pending until the connection returns, so a second trigger while one is
// running is remembered and runs once after it, instead of stacking up promises.

export function createFlusher(
  wait: () => Promise<unknown>,
  onSettled: (startedAt: number) => void,
  now: () => number = Date.now,
): () => void {
  let running = false;
  let again = false;

  const run = (): void => {
    if (running) {
      again = true;
      return;
    }
    running = true;
    const startedAt = now();
    let promise: Promise<unknown>;
    try {
      promise = wait();
    } catch {
      promise = Promise.reject(new Error("wait failed"));
    }
    promise
      .then(
        () => {
          try {
            onSettled(startedAt);
          } catch {
            // a listener failure must not break the chain
          }
        },
        () => undefined, // terminated (logout) or failed: nothing to clear
      )
      .finally(() => {
        running = false;
        if (again) {
          again = false;
          run();
        }
      });
  };

  return run;
}
