# AURORA Protocol Security Specification

## 1. Cryptographic Domain Separation

To prevent cross-context signature replay attacks, all signable payloads use strict 32-byte domain separation prefixes:

```rust
pub const DOMAIN_TRANSACTION: &[u8] = b"AURORA_L1_TRANSACTION_V1_______";
pub const DOMAIN_BLOCK:       &[u8] = b"AURORA_L1_BLOCK_HEADER_V1______";
pub const DOMAIN_VOTE:        &[u8] = b"AURORA_L1_CONSENSUS_VOTE_V1____";
pub const DOMAIN_STAKE:       &[u8] = b"AURORA_L1_STAKE_DELEGATION_V1__";
pub const DOMAIN_SLASHING:    &[u8] = b"AURORA_L1_EVIDENCE_SLASHING_V1_";
```

Before signing or verifying, the message hash is calculated as:
$$\text{MsgHash} = \text{Blake3}(\text{DomainPrefix} \parallel \text{ChainID} \parallel \text{SerializedPayload})$$

---

## 2. Replay & Malleability Defenses
1. **Chain ID Inclusion**: Transactions signed for `aurora-devnet` cannot be replayed on `aurora-testnet` or `aurora-mainnet`.
2. **Account Nonces**: Every account maintains a strictly monotonically increasing 64-bit nonce.
3. **Recent Blockhash Expiration**: Transactions must reference a recent blockhash generated within the last 150 slots (~60 seconds). Expired transactions are evicted from mempools.
4. **Canonical Signature Encoding**: Ed25519 signatures are verified using strict RFC 8032 non-malleable encoding.
