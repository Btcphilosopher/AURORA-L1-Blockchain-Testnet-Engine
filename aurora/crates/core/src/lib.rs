use aurora_crypto::hash_blake3;
use aurora_primitives::{Hash, Slot, Sparks};
use serde::{Deserialize, Serialize};

/// Protocol Constants
pub const PROTOCOL_VERSION: u32 = 1;
pub const DEFAULT_CHAIN_ID: &str = "aurora-devnet";
pub const SLOT_DURATION_MS: u64 = 400;
pub const EPOCH_LENGTH_SLOTS: u64 = 50; // Devnet: 50 slots / Mainnet: 432,000 slots
pub const DECIMALS: u32 = 9;
pub const SPARKS_PER_AURA: u64 = 1_000_000_000;

pub const BASE_TRANSACTION_FEE: Sparks = 5_000;
pub const COMPUTE_UNIT_COST: Sparks = 1;
pub const MIN_VALIDATOR_STAKE: Sparks = 50_000 * SPARKS_PER_AURA;
pub const SUPERMAJORITY_NUMERATOR: u64 = 2;
pub const SUPERMAJORITY_DENOMINATOR: u64 = 3;

/// Verifiable Sequential Clock (PoH / Sequential Hash Chain inspired ordering primitive)
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct SequentialClock {
    pub sequence: u64,
    pub current_hash: Hash,
    pub slot: Slot,
}

impl SequentialClock {
    pub fn new(genesis_hash: Hash) -> Self {
        Self {
            sequence: 0,
            current_hash: genesis_hash,
            slot: 0,
        }
    }

    /// Advance the sequential clock by `num_hashes` iterations
    pub fn tick(&mut self, num_hashes: u64) -> Hash {
        let mut h = self.current_hash;
        for _ in 0..num_hashes {
            h = hash_blake3(h.as_bytes());
        }
        self.sequence += num_hashes;
        self.current_hash = h;
        self.current_hash
    }

    /// Checkpoint an external event/transaction root into the hash chain
    pub fn record_event(&mut self, event_hash: Hash) -> Hash {
        let mut combined = Vec::with_capacity(64);
        combined.extend_from_slice(self.current_hash.as_bytes());
        combined.extend_from_slice(event_hash.as_bytes());
        self.sequence += 1;
        self.current_hash = hash_blake3(&combined);
        self.current_hash
    }

    /// Verify a sequence of tick hashes
    pub fn verify_ticks(start_hash: Hash, end_hash: Hash, num_hashes: u64) -> bool {
        let mut h = start_hash;
        for _ in 0..num_hashes {
            h = hash_blake3(h.as_bytes());
        }
        h == end_hash
    }
}
