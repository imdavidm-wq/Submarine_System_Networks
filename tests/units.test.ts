import { describe, expect, it } from 'vitest';
import { kNmToNmm } from '../src/core/units';

// Name tests after the acceptance criterion they prove (see docs/VERIFICATION.md).
// Expected values come from an independent basis, written next to the test.
describe('AC-00 unit conversion (basis: 1 kN·m = 1000 N × 1000 mm)', () => {
  it('converts 5 kN·m to 5 000 000 N·mm', () => {
    expect(kNmToNmm(5)).toBe(5_000_000);
  });
  it('rejects non-numbers rather than returning NaN', () => {
    expect(() => kNmToNmm(Number.NaN)).toThrow(RangeError);
  });
});
