/* Rare-sat planning layer — NO signing, NO broadcasting.
 *
 * Two planners, both pure functions over indexer state:
 *
 * 1) isolationPlan(indexer, ordinal, opts): the deliberate isolation
 *    transfer of spec section 5. Computes the exact split of the
 *    sat's current UTXO so the target sat lands ALONE at a known
 *    offset (offset 0 by default) in a dedicated output of a chosen
 *    postage size, with the prefix/remainder preserved in their own
 *    outputs. Dust rules are enforced in the plan: any fragment
 *    smaller than the dust threshold is merged or flagged, never
 *    silently dropped. Output = an unsigned plan object a wallet can
 *    later turn into a PSBT (wallet packet phase).
 *
 * 2) inscribePlan(indexer, ordinal, opts): ord inscription mechanics
 *    planning. A sat is directly inscribable when it currently sits
 *    in a spendable UTXO. The reveal transaction's input sats flow
 *    FIFO into the reveal output, so the plan orders the target
 *    UTXO FIRST among reveal inputs and targets sat offset 0 of the
 *    reveal output (pointer 0), prepending the isolation step when
 *    the sat is not already at offset 0 of its UTXO. Includes the
 *    commit/reveal shape, size + fee estimates at a given feerate,
 *    and every blocker that applies today (genesis-unspendable,
 *    burned, fee-recycled states, envelope size cap).
 */
export const DUST_SAT = 546;          // standard relay dust threshold for common script types
export const DEFAULT_POSTAGE_SAT = 10_000; // dedicated-UTXO size carrying the isolated sat
export const FORGE_ENVELOPE_CAP = 65_000;  // portal FORGE single-file cap, bytes

function feeFor(vsize, satPerVb) { return Math.ceil(vsize * satPerVb); }

export function isolationPlan(indexer, ordinal, opts = {}) {
  const postage = opts.postageSat ?? DEFAULT_POSTAGE_SAT;
  const satPerVb = opts.satPerVb ?? 2;
  const loc = indexer.locateSat(ordinal);
  if (!loc) return { ok: false, error: 'SAT_NOT_FOUND', ordinal };
  if (loc.status !== 'utxo') {
    return { ok: false, error: 'SAT_NOT_IN_SPENDABLE_UTXO', ordinal, status: loc.status, location: loc };
  }
  const u = indexer.utxoSats(loc.satpoint.txid, loc.satpoint.vout);
  const offset = loc.satpoint.offset;
  const value = u.valueSat;
  const prefix = offset;                       // sats before the target
  const suffix = value - offset - 1;           // sats after the target
  const warnings = [];
  const outputs = [];
  // Output plan (FIFO order matters — outputs consume the input
  // stream sequentially):
  //  1. prefix output (skipped when prefix == 0)
  //  2. dedicated output: postage sats, target sat at offset 0 —
  //     requires prefix == 0 for offset 0; when prefix > 0 the
  //     prefix output comes first and consumes exactly `prefix`,
  //     so the dedicated output still starts at the target sat.
  //  3. remainder output.
  // The dedicated output carries the target sat + (postage-1)
  // following sats; those must exist: need suffix >= postage-1,
  // otherwise the dedicated output shrinks to 1+suffix and the
  // remainder vanishes (flagged).
  let dedicated = postage;
  if (suffix < postage - 1) {
    dedicated = 1 + suffix;
    warnings.push(`UTXO tail too short for ${postage} postage; dedicated output shrinks to ${dedicated} sats.`);
  }
  const remainder = value - prefix - dedicated;
  if (prefix > 0 && prefix < DUST_SAT) {
    warnings.push(`Prefix fragment is ${prefix} sats (< dust ${DUST_SAT}): a wallet must pad the input with at least ${DUST_SAT - prefix} sats from another UTXO placed BEFORE this one, or accept the prefix merging into the dedicated output (target offset becomes ${prefix}).`);
  }
  if (remainder > 0 && remainder < DUST_SAT) {
    warnings.push(`Remainder fragment is ${remainder} sats (< dust ${DUST_SAT}): merge it into the dedicated output (postage becomes ${dedicated + remainder}) or add a padding input AFTER this one.`);
  }
  if (prefix > 0) outputs.push({ role: 'prefix_preserve', valueSat: prefix, containsTarget: false });
  outputs.push({ role: 'dedicated_rare_sat', valueSat: dedicated, containsTarget: true, targetOffset: 0 });
  if (remainder > 0) outputs.push({ role: 'remainder_preserve', valueSat: remainder, containsTarget: false });
  const estVsize = 10 + 68 + outputs.length * 43; // 1 P2TR-ish input, outputs approx — estimate only
  return {
    ok: true, kind: 'ISOLATION_PLAN', ordinal,
    rarity: loc.rarity, exotics: loc.exotics ?? undefined,
    sourceUtxo: { outpoint: `${u.outpoint}`, valueSat: value, address: u.address, targetOffset: offset },
    outputs,
    estimatedFeeSat: feeFor(estVsize, satPerVb),
    estimatedVsize: estVsize, satPerVb,
    warnings,
    requiresWalletAuthorization: true,
    broadcast: false, signed: false,
    note: 'PLAN ONLY — no transaction was built, signed, or broadcast. A wallet turns this plan into a PSBT and the owner authorizes it (wallet packet phase).',
  };
}

export function inscribePlan(indexer, ordinal, opts = {}) {
  const satPerVb = opts.satPerVb ?? 2;
  const contentBytes = opts.contentBytes ?? null;
  const loc = indexer.locateSat(ordinal);
  if (!loc) return { ok: false, error: 'SAT_NOT_FOUND', ordinal };
  const blockers = [];
  if (loc.status === 'genesis_unspendable') blockers.push('GENESIS_UNSPENDABLE: the genesis coinbase output never entered the UTXO set and cannot be spent.');
  if (loc.status === 'burned') blockers.push('BURNED: this sat was sent to an unspendable output.');
  if (loc.status === 'destroyed') blockers.push('DESTROYED: displaced by a duplicate-txid output (ord BIP rule).');
  if (loc.status === 'unissued_or_destroyed') blockers.push('NOT_IN_UTXO_SET: sat is not in any live UTXO.');
  if (contentBytes !== null && contentBytes > FORGE_ENVELOPE_CAP) {
    blockers.push(`ENVELOPE_TOO_LARGE: ${contentBytes} bytes exceeds the FORGE single-inscription cap of ${FORGE_ENVELOPE_CAP} bytes.`);
  }
  const directlyInscibable = loc.status === 'utxo';
  const steps = [];
  if (directlyInscibable) {
    const atZero = loc.satpoint.offset === 0;
    if (!atZero) {
      steps.push({
        step: 1, action: 'ISOLATE_FIRST',
        detail: `Sat sits at offset ${loc.satpoint.offset} of ${loc.satpoint.txid}:${loc.satpoint.vout}. Run the isolation plan so the sat starts a dedicated UTXO at offset 0.`,
        planEndpoint: `/sats/${ordinal}/isolation-plan`,
      });
    }
    steps.push({
      step: steps.length + 1, action: 'COMMIT',
      detail: 'Wallet creates a commit transaction funding a P2TR output that commits to the reveal script (envelope with the content). Commit output value must cover reveal fee + postage.',
    });
    steps.push({
      step: steps.length + 1, action: 'REVEAL',
      detail: 'Reveal transaction spends the commit output AND the target-sat UTXO. INPUT ORDER IS THE MECHANIC: the target-sat UTXO is reveal input #0 after the commit input handling used by the wallet packet, and the inscribed sat must be the FIRST sat of the reveal output — with the target at offset 0 of its UTXO and placed first, the pointer is 0. Any other sat-bearing inputs must come after, or the pointer must be set to the exact cumulative offset.',
      pointer: 0,
      targetInputFirst: true,
    });
  }
  // Reveal vsize estimate: base + witness envelope (~ content/4 weight
  // discount approximated at contentBytes bytes => +contentBytes/4 vB
  // for witness data, plus script overhead ~120 vB).
  const estRevealVsize = contentBytes !== null
    ? Math.ceil(180 + contentBytes / 4) : null;
  return {
    ok: blockers.length === 0, kind: 'INSCRIBE_PLAN', ordinal,
    rarity: loc.rarity, status: loc.status,
    location: loc.satpoint ? { satpoint: loc.satpoint, address: loc.address } : null,
    directlyInscibable,
    steps, blockers,
    estimates: estRevealVsize !== null
      ? { revealVsize: estRevealVsize, revealFeeSat: feeFor(estRevealVsize, satPerVb), satPerVb, forgeServiceFeeNote: 'FORGE inscribe service fee is 0.05 KAT/KB + network at the current gateway fee model; the wallet packet computes the final figures.' }
      : { note: 'Pass contentBytes for a reveal fee estimate.' },
    requiresWalletAuthorization: true,
    broadcast: false, signed: false,
    note: 'PLAN ONLY — FORGE executes inscriptions through the wallet packet; this endpoint prepares the sat-targeting plan the packet consumes.',
  };
}
