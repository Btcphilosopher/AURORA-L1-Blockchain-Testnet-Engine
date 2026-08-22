# AURORA L1 Architecture Specification

## 1. System Design Principles

AURORA is architected around 5 core tenets:
1. **Deterministic Execution**: Given state $S_t$ and ordered block $B_{t+1}$, every validator derives identical $S_{t+1}$ and Merkle state root $R_{t+1}$.
2. **Parallel Scheduling**: Transactions that touch disjoint account state partitions are scheduled across concurrent worker threads without state lock contention.
3. **Pipelined Consensus**: Leader block proposals, transaction execution, BFT voting, and finality verification operate in overlapping pipelines.
4. **Verifiable Sequential Ordering**: A cryptographic clock generates sequential tick hashes guaranteeing continuous verifiable elapsed time.
5. **Fail-Closed Security**: Any protocol invariant violation (invalid signature, state divergence, double proposal) triggers immediate rejection and stake slashing.

---

## 2. Parallel Execution Scheduler

### 2.1 Access List Declaration
Every AURORA transaction explicitly declares its read/write memory foot-print:
```rust
pub struct AccessList {
    pub read_accounts: Vec<Address>,
    pub write_accounts: Vec<Address>,
}
```

### 2.2 Conflict Detection Matrix
Two transactions $T_1$ and $T_2$ can execute concurrently if and only if:
$$\text{Write}(T_1) \cap (\text{Read}(T_2) \cup \text{Write}(T_2)) = \emptyset \quad \land \quad \text{Write}(T_2) \cap (\text{Read}(T_1) \cup \text{Write}(T_1)) = \emptyset$$

### 2.3 Dependency Directed Acyclic Graph (DAG)
The execution scheduler dynamically constructs a dependency graph:
1. Vertices: Transactions $\{T_0, T_1, \dots, T_n\}$.
2. Directed Edges: $(T_i \to T_j)$ exists if $i < j$ and $T_j$ conflicts with $T_i$.
3. Topological Batching: Transactions at depth 0 execute in Parallel Batch 0. Upon batch completion, dirty state caches commit to the staging trie, and Batch 1 begins.

```
[Block Transactions]
       │
       ▼
[Access List Parser]
       │
       ▼
[DAG Conflict Analyzer]
       │
  ┌────┴───────────────────────────┐
  ▼                                ▼
[Batch 0: Disjoint Tx A, C, E]   [Pending Batch 1: Tx B (depends on A)]
  │ (Rayon Threadpool)             │
  ▼                                ▼
[Stage State Delta] ────────────► [Execute Batch 1: Tx B, D]
                                   │
                                   ▼
                            [State Root Merkle]
```

---

## 3. Account State Model

Accounts are 32-byte addressable storage records:
```rust
pub struct Account {
    pub address: Address,
    pub balance: u64,          // Base units (9 decimals)
    pub owner: Address,        // Program ID that controls mutations
    pub executable: bool,      // Whether account holds executable bytecode
    pub nonce: u64,            // Replay protection sequence
    pub data: Vec<u8>,         // Arbitrary program storage
    pub rent_epoch: u64,
}
```

---

## 4. State Root & Merkle Authenticated Storage

AURORA uses a 16-ary Sparse Merkle Tree (SMT) with BLAKE3 hashing.
- State Root: $R_{\text{state}} = \text{SMT\_Root}(\{ \text{Blake3}(\text{Address}_i) \to \text{Blake3}(\text{Account}_i) \})$
- Transaction Root: $R_{\text{tx}} = \text{Merkle\_Root}(\{ \text{TxHash}_0, \dots, \text{TxHash}_k \})$
- Receipt Root: $R_{\text{receipt}} = \text{Merkle\_Root}(\{ \text{ReceiptHash}_0, \dots, \text{ReceiptHash}_k \})$

This allows light clients and RPC queries to verify account balances and execution receipts via logarithmic Merkle inclusion proofs.
