use aurora_consensus::Vote;
use aurora_crypto::{hash_blake3, Keypair, DOMAIN_BLOCK};
use aurora_execution::{ParallelExecutor, TransactionReceipt};
use aurora_primitives::{Hash, PublicKey, ReceiptRoot, Signature, Slot, StateRoot, TransactionRoot};
use aurora_state::StateDB;
use aurora_transaction::Transaction;
use serde::{Deserialize, Serialize};

/// Canonical Block Header
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct BlockHeader {
    pub version: u32,
    pub chain_id: String,
    pub slot: Slot,
    pub parent_hash: Hash,
    pub state_root: StateRoot,
    pub transaction_root: TransactionRoot,
    pub receipt_root: ReceiptRoot,
    pub leader: PublicKey,
    pub timestamp_ms: u64,
    pub clock_sequence: u64,
}

impl BlockHeader {
    pub fn hash(&self) -> Hash {
        let serialized = bincode::serialize(self).unwrap_or_default();
        hash_blake3(&serialized)
    }
}

/// Full Canonical Block
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Block {
    pub header: BlockHeader,
    pub transactions: Vec<Transaction>,
    pub votes: Vec<Vote>,
    pub signature: Signature,
}

impl Block {
    pub fn hash(&self) -> Hash {
        self.header.hash()
    }

    /// Produce a new block at the designated slot
    pub fn produce_block(
        leader_keypair: &Keypair,
        chain_id: &str,
        slot: Slot,
        parent_hash: Hash,
        state_db: &StateDB,
        mempool_transactions: Vec<Transaction>,
        clock_sequence: u64,
    ) -> (Self, Vec<TransactionReceipt>) {
        // 1. Parallel execution over state DB
        let (receipts, state_root) =
            ParallelExecutor::execute_block(state_db, &mempool_transactions);

        // 2. Compute Transaction Root Merkle
        let tx_hashes: Vec<Hash> = mempool_transactions.iter().map(|tx| tx.hash()).collect();
        let transaction_root = Self::compute_merkle_root(&tx_hashes);

        // 3. Compute Receipt Root Merkle
        let receipt_hashes: Vec<Hash> = receipts.iter().map(|r| r.hash()).collect();
        let receipt_root = Self::compute_merkle_root(&receipt_hashes);

        let now_ms = chrono::Utc::now().timestamp_millis() as u64;

        let header = BlockHeader {
            version: 1,
            chain_id: chain_id.to_string(),
            slot,
            parent_hash,
            state_root,
            transaction_root,
            receipt_root,
            leader: leader_keypair.public_key(),
            timestamp_ms: now_ms,
            clock_sequence,
        };

        let header_bytes = bincode::serialize(&header).unwrap_or_default();
        let signature = leader_keypair.sign_domain(DOMAIN_BLOCK, chain_id, &header_bytes);

        let block = Self {
            header,
            transactions: mempool_transactions,
            votes: Vec::new(),
            signature,
        };

        (block, receipts)
    }

    fn compute_merkle_root(hashes: &[Hash]) -> Hash {
        if hashes.is_empty() {
            return Hash::ZERO;
        }
        let mut current_level = hashes.to_vec();
        while current_level.len() > 1 {
            let mut next = Vec::with_capacity((current_level.len() + 1) / 2);
            for chunk in current_level.chunks(2) {
                if chunk.len() == 2 {
                    let mut combined = [0u8; 64];
                    combined[0..32].copy_from_slice(chunk[0].as_bytes());
                    combined[32..64].copy_from_slice(chunk[1].as_bytes());
                    next.push(hash_blake3(&combined));
                } else {
                    next.push(chunk[0]);
                }
            }
            current_level = next;
        }
        current_level[0]
    }
}
