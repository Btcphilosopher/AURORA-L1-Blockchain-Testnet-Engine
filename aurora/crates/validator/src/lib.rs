use aurora_crypto::hash_blake3;
use aurora_primitives::{Address, Epoch, Hash, PublicKey, Slot, Sparks};
use serde::{Deserialize, Serialize};

/// Validator Record in Consensus Set
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Validator {
    pub moniker: String,
    pub identity_pubkey: PublicKey,
    pub vote_address: Address,
    pub active_stake: Sparks,
    pub commission_rate_bps: u16, // e.g. 500 = 5.00%
    pub is_active: bool,
    pub is_slashed: bool,
    pub uptime_percentage: f32,
    pub last_vote_slot: Slot,
}

/// Dynamic Validator Set
#[derive(Clone, Debug, Default, Serialize, Deserialize)]
pub struct ValidatorSet {
    pub epoch: Epoch,
    pub validators: Vec<Validator>,
}

impl ValidatorSet {
    pub fn total_active_stake(&self) -> Sparks {
        self.validators
            .iter()
            .filter(|v| v.is_active && !v.is_slashed)
            .map(|v| v.active_stake)
            .sum()
    }

    /// Calculate supermajority quorum threshold (>= 2/3 * W + 1)
    pub fn supermajority_threshold(&self) -> Sparks {
        let total = self.total_active_stake();
        (total * 2) / 3 + 1
    }

    /// Stake-weighted deterministic leader selection for a given slot
    pub fn get_leader_for_slot(&self, slot: Slot, epoch_seed: Hash) -> Option<PublicKey> {
        let active: Vec<&Validator> = self
            .validators
            .iter()
            .filter(|v| v.is_active && !v.is_slashed && v.active_stake > 0)
            .collect();

        if active.is_empty() {
            return None;
        }

        let total_stake = self.total_active_stake();
        if total_stake == 0 {
            return None;
        }

        // Pseudo-random deterministic sampling using seed and slot
        let mut hash_input = Vec::with_capacity(40);
        hash_input.extend_from_slice(epoch_seed.as_bytes());
        hash_input.extend_from_slice(&slot.to_le_bytes());
        let seed_hash = hash_blake3(&hash_input);

        let mut sample_int = [0u8; 8];
        sample_int.copy_from_slice(&seed_hash.as_bytes()[0..8]);
        let random_value = u64::from_le_bytes(sample_int) % total_stake;

        let mut cumulative = 0u64;
        for v in active {
            cumulative += v.active_stake;
            if random_value < cumulative {
                return Some(v.identity_pubkey);
            }
        }

        self.validators.first().map(|v| v.identity_pubkey)
    }
}
