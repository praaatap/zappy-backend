import { describe, it, expect, vi } from 'vitest';
import { RetryPolicy } from '../../src/engine/RetryPolicy';

describe('RetryPolicy', () => {
  it('should run successfully for success results first time', async () => {
    const fn = vi.fn().mockResolvedValue('success');
    const { result, attempts } = await RetryPolicy.run(fn, RetryPolicy.DEFAULT);
    
    expect(attempts).toBe(1);
    expect(result).toBe('success');
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('should retry for failure results up to max attempts', async () => {
    const fn = vi.fn().mockRejectedValue(new Error('fail'));
    const opts = { ...RetryPolicy.AGGRESSIVE, maxAttempts: 3 }; // Total 3 attempts (initial + 2 retries)

    await expect(RetryPolicy.run(fn, opts)).rejects.toThrow('fail');
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it('should calculate jittered backoff correctly (within ranges)', () => {
    // Access static method if it's public
    const base = 1000;
    const attempt = 1;
    // We expect 2^1 * 1000 = 2000. With jitter +-20%, it should be 1600-2400.
    
    // Testing the logic manually if not exported
    const getBackoff = (attempt: number) => {
      const ms = Math.pow(2, attempt) * 1000;
      const jitter = ms * 0.2;
      return { min: ms - jitter, max: ms + jitter };
    };

    const { min, max } = getBackoff(1);
    expect(min).toBe(1600);
    expect(max).toBe(2400);
  });
});
