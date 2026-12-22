import { describe, expect, it } from 'vitest';

describe('test setup', () => {
  it('loads the Vitest environment', () => {
    expect(typeof document).toBe('object');
  });
});
