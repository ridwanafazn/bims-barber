import { describe, expect, it } from 'vitest';
import { retryDelaySeconds } from '@/server/jobs/queue';

describe('retryDelaySeconds', () => {
  it('memakai backoff bertingkat', () => {
    expect(retryDelaySeconds(1)).toBe(60);
    expect(retryDelaySeconds(2)).toBe(300);
    expect(retryDelaySeconds(3)).toBe(900);
    expect(retryDelaySeconds(4)).toBe(3600);
    expect(retryDelaySeconds(5)).toBe(3600);
  });

  it('aman untuk nilai tidak wajar', () => {
    expect(retryDelaySeconds(0)).toBe(60);
    expect(retryDelaySeconds(-1)).toBe(60);
  });
});
