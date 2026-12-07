// src/core/ holds pure logic: no DOM, no storage, no network. Everything here is unit-tested.
// The UI (src/main.ts and src/ui/) only reads inputs, calls core functions and draws results.

/** Converts kilonewton-metres to newton-millimetres. Example of a small, tested core function. */
export function kNmToNmm(kNm: number): number {
  if (!Number.isFinite(kNm)) throw new RangeError(`kNm must be a finite number, got ${kNm}`);
  return kNm * 1e6;
}
