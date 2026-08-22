use aurora_primitives::{Hash, Slot};
use serde::{Deserialize, Serialize};

/// Discrete block finality levels
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
pub enum FinalityStatus {
    /// Received and processed by local validator
    Processed,
    /// Prevoted by supermajority (>2/3 active stake)
    Confirmed,
    /// Committed across 2 consecutive supermajority rounds
    Finalized,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct FinalityCheckpoint {
    pub slot: Slot,
    pub block_hash: Hash,
    pub status: FinalityStatus,
    pub timestamp_ms: u64,
}
