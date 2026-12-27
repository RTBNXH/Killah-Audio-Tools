/* Mathematical exotic attributes of an ordinal number.
 * Objective properties of the integer only — no community labels here
 * (historical labels live in the separate history layer). All checks
 * are exact (BigInt where needed) and composable: a sat can carry
 * several attributes at once.
 */
function isPalindrome(s) {
  for (let i = 0, j = s.length - 1; i < j; i++, j--) {
    if (s[i] !== s[j]) return false;
  }
  return s.length >= 2;
}
function allSameDigit(s) {
  return s.length >= 3 && [...s].every((c) => c === s[0]);
}
function trailingZeros(s) {
  let n = 0;
  for (let i = s.length - 1; i >= 0 && s[i] === '0'; i--) n++;
  return n;
}
/* Deterministic Miller–Rabin for n < 3.3e24 (covers all KAT ordinals,
 * max ~2.1e15, with wide margin) using the known 12-base set. */
function isPrime(n) {
  if (n < 2n) return false;
  for (const p of [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n]) {
    if (n === p) return true;
    if (n % p === 0n) return false;
  }
  let d = n - 1n, r = 0n;
  while ((d & 1n) === 0n) { d >>= 1n; r++; }
  for (const a of [2n, 3n, 5n, 7n, 11n, 13n, 17n]) {
    let x = modPow(a, d, n);
    if (x === 1n || x === n - 1n) continue;
    let composite = true;
    for (let i = 0n; i < r - 1n; i++) {
      x = (x * x) % n;
      if (x === n - 1n) { composite = false; break; }
    }
    if (composite) return false;
  }
  return true;
}
function modPow(b, e, m) {
  let r = 1n;
  b %= m;
  while (e > 0n) {
    if (e & 1n) r = (r * b) % m;
    b = (b * b) % m;
    e >>= 1n;
  }
  return r;
}
function isqrt(n) {
  if (n < 0n) throw new Error('NEGATIVE');
  if (n < 2n) return n;
  let x = n, y = (x + 1n) >> 1n;
  while (y < x) { x = y; y = (x + n / x) >> 1n; }
  return x;
}
function icbrt(n) {
  if (n < 0n) throw new Error('NEGATIVE');
  if (n < 2n) return n;
  let x = n, y = (2n * x + n / (x * x)) / 3n;
  while (y < x) { x = y; y = (2n * x + n / (x * x)) / 3n; }
  return x;
}
function isPerfectSquare(n) {
  if (n < 0n) return false;
  const r = isqrt(n);
  return r * r === n;
}
function isPerfectCube(n) {
  if (n < 0n) return false;
  const r = icbrt(n);
  return r * r * r === n;
}
function isFibonacci(n) {
  // n is Fibonacci iff 5n^2 + 4 or 5n^2 - 4 is a perfect square.
  const t = 5n * n; // 5n^2
  return isPerfectSquare(t + 4n) || isPerfectSquare(t - 4n);
}
/* Fast numeric square/cube/fibonacci for safe integers: Math.sqrt /
 * Math.cbrt doubles are exact enough below 2^53 with a correction
 * step, and the products stay below 2^53 so checks are exact. */
function isSquareNum(v) {
  let r = Math.round(Math.sqrt(v));
  while ((r + 1) * (r + 1) <= v) r++;
  while (r * r > v) r--;
  return r * r === v;
}
function isCubeNum(v) {
  let r = Math.round(Math.cbrt(v));
  while ((r + 1) ** 3 <= v) r++;
  while (r ** 3 > v) r--;
  return r ** 3 === v;
}
function isFibNum(v) {
  const t = 5 * v * v;
  return isSquareNum(t + 4) || (t >= 4 && isSquareNum(t - 4));
}
/** All exotic attributes of an ordinal (array of stable ids).
 * opts.skipPrime: range scans skip prime enumeration (primes are
 * dense; prime is a single-sat lookup attribute — documented). */
export function exoticAttributes(ordinal, opts = {}) {
  if (!Number.isSafeInteger(ordinal) || ordinal < 0) throw new Error('BAD_ORDINAL');
  const s = String(ordinal);
  const out = [];
  if (isPalindrome(s)) out.push('palindrome');
  if (allSameDigit(s)) out.push('repeating_digits');
  const tz = trailingZeros(s);
  if (ordinal > 0 && tz >= 5) out.push('round_number'); // >= 5 trailing zeros
  if (!opts.skipPrime && isPrime(BigInt(ordinal))) out.push('prime');
  if (isSquareNum(ordinal)) out.push('perfect_square');
  if (isCubeNum(ordinal)) out.push('perfect_cube');
  if (isFibNum(ordinal)) out.push('fibonacci');
  return out;
}
export const EXOTIC_KINDS = ['palindrome', 'repeating_digits', 'round_number',
  'prime', 'perfect_square', 'perfect_cube', 'fibonacci'];
/* Generate candidate ordinals of a kind at or below maxSat, ascending.
 * Used by the exotics browser; generation is mathematical, then each
 * candidate is verified with exoticAttributes(). */
export function generateExoticCandidates(kind, maxSat, limit = 200) {
  const out = [];
  const push = (v) => { if (v <= maxSat && v >= 0) out.push(v); };
  if (kind === 'palindrome') {
    for (let half = 1; out.length < limit * 2 && half <= 9_999_999; half++) {
      const hs = String(half);
      const even = Number(hs + [...hs].reverse().join(''));
      const odd = Number(hs + [...hs.slice(0, -1)].reverse().join(''));
      if (even > maxSat && odd > maxSat && hs.length >= 7) break;
      push(odd); push(even);
    }
  } else if (kind === 'repeating_digits') {
    for (let d = 1; d <= 9; d++) {
      let v = 0;
      for (let len = 0; len < 16; len++) { v = v * 10 + d; if (v > maxSat) break; push(v); }
    }
  } else if (kind === 'round_number') {
    for (let step = 100_000; step <= maxSat; step *= 10) {
      for (let v = step; v <= maxSat && out.length < limit * 4; v += step) push(v);
    }
  } else if (kind === 'perfect_square') {
    for (let r = 0; ; r++) { const v = r * r; if (v > maxSat) break; push(v); }
  } else if (kind === 'perfect_cube') {
    for (let r = 0; ; r++) { const v = r ** 3; if (v > maxSat) break; push(v); }
  } else if (kind === 'fibonacci') {
    let a = 0, b = 1;
    while (a <= maxSat) { push(a); [a, b] = [b, a + b]; }
  } else if (kind === 'prime') {
    // Primes are dense; return the first `limit` primes above 0 is not
    // useful — callers pass a window via search instead. Here: primes
    // in the first 1,000,000 ordinals only, clearly bounded.
    const lim = Math.min(maxSat, 1_000_000);
    const sieve = new Uint8Array(lim + 1).fill(1);
    sieve[0] = 0; if (lim >= 1) sieve[1] = 0;
    for (let i = 2; i * i <= lim; i++) if (sieve[i]) {
      for (let j = i * i; j <= lim; j += i) sieve[j] = 0;
    }
    for (let i = 2; i <= lim && out.length < limit; i++) if (sieve[i]) out.push(i);
    return out.sort((a, b) => a - b);
  } else {
    throw new Error('BAD_EXOTIC_KIND');
  }
  return [...new Set(out)].sort((a, b) => a - b).slice(0, limit);
}
