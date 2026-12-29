# Katoshi — KAT Unit Specification

**Decision date:** 2026-12-29
**Decided by:** Ivan (DeWayn Blaze, RTBNXH)

## Denomination

- **1 KAT = 100,000,000 Katoshi** (10^8)
- **Katoshi** is the user-facing name for the smallest indivisible unit of KAT.
- 0.00000001 KAT = 1 Katoshi
- Block reward example: 12.375 KAT = 1,237,500,000 Katoshi

The same denomination applies on testnet and mainnet.

## Consensus status: display name only, no fork

Katoshi is a naming/display decision. It is **not** a consensus change:

- Amount arithmetic is unchanged: amounts remain int64 counts of the smallest unit.
- No change to supply, block reward, halving, fee rules, transaction format, or validation.
- No fork, soft or hard, is required or implied by this document.
- Existing balances, UTXOs, and signed transactions are unaffected; only the label changes.

## Naming guidance for software

- User-facing labels should read **Katoshi** (plural also Katoshi) and fee rates **Katoshi/vB**.
- Internal code identifiers and API/JSON field names may retain `satoshi` / `sat` for compatibility with Bitcoin-derived tooling. Renaming internal fields is optional and must not break API compatibility.
- Where both appear, document that 1 Katoshi = 1 smallest unit, numerically identical to the unit previously labeled satoshi in KAT software.

## Examples

| KAT | Katoshi |
| --- | --- |
| 1 | 100,000,000 |
| 12.375 (block reward) | 1,237,500,000 |
| 0.001 | 100,000 |
| 0.00000001 | 1 |

Function over hype. Evidence over promises. Build functional technology that lasts.
