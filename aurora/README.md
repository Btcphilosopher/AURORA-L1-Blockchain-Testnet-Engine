# AURORA Layer-1 Blockchain Protocol

[![Rust](https://img.shields.io/badge/rust-stable-brightgreen.svg)](https://www.rust-lang.org/)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![Status](https://img.shields.io/badge/status-experimental--testnet-orange.svg)](#security-notice)

> **Important Security Notice**:
> This is experimental blockchain software and has not undergone an independent security audit.
> Before any real-money deployment, formal review, cryptographic review, consensus audit,
> networking audit, economic analysis, adversarial testing, and an independent security audit are required.

---

## 🌌 Overview

**AURORA** is an independent, high-performance Layer-1 Proof-of-Stake blockchain and native cryptocurrency (**AURA**). Designed from first principles, AURORA combines lessons from modern ultra-fast PoS architectures:
- **Sub-Second Finality**: 400ms target slot duration with fast BFT supermajority finality (2 slots / ~800ms).
- **Parallel Execution Scheduler**: Declarative Read/Write account access lists resolved into dynamic dependency DAGs executed over parallel worker pools.
- **Verifiable Sequential Clock**: Cryptographic ordering primitive producing continuous state sequencing and deterministic block timestamps.
- **Stake-Weighted BFT Consensus**: Deterministic leader schedule per epoch with Byzantine fault-tolerant voting, quorum thresholds ($\ge 2/3 + 1$), and slashing for equivocation.
- **Deterministic Sparse State Trie**: Merkle-authenticated state tree ensuring cryptographic verification of every account balance, nonce, and contract storage root.

---

## 🏛 Architecture Summary

```
                           AURORA L1
                               │
               ┌───────────────┼───────────────┐
               │               │               │
            CLIENT           WALLET           RPC
               │               │               │
               └───────────────┼───────────────┘
                               │
                            MEMPOOL
                               │
                        LEADER SCHEDULE
                               │
                        BLOCK PRODUCTION
                               │
                     ┌─────────┴─────────┐
                     │                   │
               PARALLEL EXECUTION      CLOCK
                     │                   │
                     └─────────┬─────────┘
                               │
                             STATE
                               │
                     ┌─────────┴─────────┐
                     │                   │
                  VOTING              STORAGE
                     │
                  FINALITY
                     │
                   PoS
                     │
            ┌────────┴────────┐
            │                 │
       VALIDATORS        DELEGATORS
            │                 │
            └────────┬────────┘
                     │
                  REWARDS
```

---

## 📦 Workspace Structure

```
aurora/
├── Cargo.toml                  # Cargo workspace manifest
├── README.md                   # System overview & quickstart
├── ARCHITECTURE.md             # System architecture & parallel scheduler spec
├── CONSENSUS.md                # BFT-PoS consensus & fork choice specification
├── ECONOMICS.md                # AURA tokenomics, inflation & fee schedule
├── SECURITY.md                 # Security assumptions & invariants
├── THREAT_MODEL.md             # 33% / 51% Byzantine threat analysis
├── OPERATIONS.md               # Node operator & validator setup guide
├── configs/                    # Genesis and validator configurations
│   ├── genesis.json
│   ├── validator1.toml
│   └── validator2.toml
├── crates/
│   ├── primitives/             # Hash, Address, Signature, Slot, Epoch
│   ├── crypto/                 # Ed25519, Blake3, SHA-256, Domain separation
│   ├── core/                   # Protocol constants, traits, clock ticks
│   ├── accounts/               # Account model & state structures
│   ├── transaction/            # Compact binary format & Access Lists
│   ├── state/                  # Authenticated state trie & Merkle roots
│   ├── storage/                # RocksDB backend & storage abstractions
│   ├── execution/              # Parallel DAG execution scheduler & receipts
│   ├── staking/                # Stake accounts, delegation & commission
│   ├── validator/              # Validator sets & stake-weighted leader schedule
│   ├── consensus/              # BFT voting engine, supermajority & slashing
│   ├── block-production/       # Leader pipeline, clock ticks, block packaging
│   ├── mempool/                # Concurrent tx pool with priority fees
│   ├── networking/             # P2P gossip, block/tx/vote propagation
│   ├── finality/               # Finality state machine (Proposed -> Finalized)
│   ├── rpc/                    # JSON-RPC 2.0 & WebSocket pub/sub APIs
│   ├── wallet/                 # Ed25519 key derivation & client SDK
│   ├── genesis/                # Deterministic genesis generation
│   └── cli/                    # `aurora` command-line utility
├── node/                       # Full node & validator binary
├── tests/                      # Multi-node consensus & adversarial test suite
└── benches/                    # Criterion performance benchmarks
```

---

## ⚡ Quickstart

### Prerequisites
- Rust 1.75+ (Stable toolchain)
- LLVM / Clang
- CMake (for RocksDB compilation)

### Build the Node & CLI
```bash
cargo build --release
```

### Run Genesis Generation
```bash
cargo run --bin aurora -- genesis --config configs/genesis.json --output ./data/genesis.bin
```

### Launch Validator Node
```bash
cargo run --bin aurora-node -- --config configs/validator1.toml --data-dir ./data/val1
```

### Check Balance & Transfer via CLI
```bash
# Generate keypair
aurora keygen --output ~/.aurora/id.json

# Query balance
aurora balance aura1qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq4d7f8k

# Send native AURA
aurora transfer aura1recipient99999999999999999999999 50.0 --keypair ~/.aurora/id.json
```

---

## 🪙 Token Specifications
- **Name**: AURORA
- **Ticker**: AURA
- **Decimals**: 9 (1 AURA = $10^9$ Base Units / "Sparks")
- **Initial Supply**: 500,000,000 AURA
- **Target Slot Time**: 400 milliseconds
- **Epoch Duration**: 432,000 slots (~48 hours on mainnet, 50 slots on devnet)
- **Minimum Validator Stake**: 50,000 AURA
