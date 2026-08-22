# AURORA BFT-PoS Consensus Specification

## 1. Consensus Overview

AURORA implements a pipelined, stake-weighted Byzantine Fault Tolerant (BFT) Proof-of-Stake consensus mechanism.
Consensus proceeds in **Slots** (400ms target), grouped into **Epochs** (432,000 slots on mainnet, 50 slots on devnet).

---

## 2. Supermajority Quorum Rules

Consensus safety requires that no two conflicting blocks can be finalized at the same slot.
- **Active Stake**: Total active validator stake at epoch boundary: $W = \sum_{v \in V} w(v)$.
- **Supermajority Threshold**:
  $$\text{Quorum}(W) = \left\lfloor \frac{2 \cdot W}{3} \right\rfloor + 1$$
- **Finality Condition**: A block $B_s$ at slot $s$ reaches **FINALIZED** state when it accumulates valid cryptographic commit signatures from validators representing at least $Q \ge \text{Quorum}(W)$ active stake.

---

## 3. Four-Stage Block Lifecycle

```
[PROPOSED] ──► [VOTED] ──► [JUSTIFIED] ──► [FINALIZED]
 (Leader)     (Validators)   (>2/3 Prev)     (>2/3 Commit)
```

1. **PROPOSED**: The designated slot leader packs mempool transactions, executes in parallel, computes Merkle roots, signs with domain `AURORA_BLOCK`, and broadcasts to the P2P gossip mesh.
2. **VOTED**: Validators verify parent hash, clock ticks, execution results, and state root. If valid, they broadcast an `AURORA_VOTE` message.
3. **JUSTIFIED**: When vote weight $\ge \frac{2}{3}W + 1$, the block enters justified state.
4. **FINALIZED**: Commit round verifies justification quorum, finalizing the block as an immutable canonical checkpoint.

---

## 4. Leader Schedule Generation

For each epoch $E$, a deterministic pseudo-random leader schedule is computed at epoch boundary $E-1$:
$$\text{Seed}_E = \text{Blake3}(\text{StateRoot}_{E-1} \parallel \text{EpochNumber})$$
$$\text{Leader}(\text{slot}) = \text{WeightedSample}(\text{ValidatorSet}_E, \text{Seed}_E, \text{slot})$$

Validators cannot influence their assigned leader slots without altering canonical historical state roots.

---

## 5. Fork Choice Rule (LMD-GHOST with Weight Anchors)

In the presence of network partitions or transient forks:
1. Canonical chain must extend the most recent **FINALIZED** checkpoint.
2. Ties between competing valid branches are resolved by selecting the fork with the greatest cumulative stake-weighted vote endorsements.
3. If a slot leader fails to propose within $1.5 \times \text{SlotDuration}$, the network advances to the next slot with an empty skip-block.

---

## 6. Slashing & Misbehaviour Penalties

The protocol deterministically detects and penalizes Byzantine acts:
1. **Double Proposal**: Leader signing two distinct block headers at the same slot.
   - **Penalty**: 100% of self-bonded stake slashed; validator permanently tombstoned.
2. **Equivocation / Double Voting**: Validator signing conflicting votes for the same slot height.
   - **Penalty**: 50% stake slashed, 50% burned, delegator cooling penalty.
3. **Liveness / Inactivity Penalty**: Missing $> 10\%$ of voting slots in an epoch forfeits epoch rewards.
