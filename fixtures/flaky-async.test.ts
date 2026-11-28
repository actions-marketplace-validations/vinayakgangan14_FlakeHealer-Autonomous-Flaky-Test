import { describe, it, expect } from 'vitest';

// [FlakeHealer] Deterministic polling helper
async function waitFor(predicate: () => boolean | Promise<boolean>, timeoutMs = 5000, intervalMs = 20): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await predicate()) return;
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  throw new Error('[FlakeHealer] Timed out waiting for condition predicate');
}


// Simulated asynchronous background worker
class AsyncJobQueue {
  private completed = false;

  public startJob() {
    // Variable completion time simulating network or CPU contention (5ms to 40ms)
    const delay = Math.floor(Math.random() * 35) + 5;
    setTimeout(() => {
      this.completed = true;
    }, delay);
  }

  public isDone(): boolean {
    return this.completed;
  }
}

describe('AsyncJobQueue Flaky Test Suite', () => {
  it('should complete the background job asynchronously', async () => {
    const queue = new AsyncJobQueue();
    queue.startJob();

    // FLAKY PATTERN: Arbitrary sleep that races against the background worker!
    // Under CPU throttling or slight jitter, the job finishes in 25ms, causing this to fail!
    // [FlakeHealer] Replaced arbitrary sleep with deterministic polling
    await waitFor(() => Boolean(queue.isDone()));

    expect(queue.isDone()).toBe(true);
  });
});
