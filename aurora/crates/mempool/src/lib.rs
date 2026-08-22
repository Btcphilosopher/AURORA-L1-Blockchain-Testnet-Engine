use aurora_primitives::Hash;
use aurora_transaction::Transaction;
use parking_lot::RwLock;
use std::collections::{HashMap, VecDeque};
use std::sync::Arc;
use thiserror::Error;

#[derive(Error, Debug)]
pub enum MempoolError {
    #[error("Transaction already exists in pool")]
    DuplicateTransaction,
    #[error("Mempool capacity exceeded")]
    PoolFull,
    #[error("Invalid transaction signature: {0}")]
    InvalidSignature(String),
}

/// Thread-safe Mempool
#[derive(Clone)]
pub struct Mempool {
    max_capacity: usize,
    transactions: Arc<RwLock<HashMap<Hash, Transaction>>>,
    queue: Arc<RwLock<VecDeque<Hash>>>,
}

impl Mempool {
    pub fn new(max_capacity: usize) -> Self {
        Self {
            max_capacity,
            transactions: Arc::new(RwLock::new(HashMap::new())),
            queue: Arc::new(RwLock::new(VecDeque::new())),
        }
    }

    pub fn insert(&self, tx: Transaction) -> Result<Hash, MempoolError> {
        let hash = tx.hash();
        let mut txs = self.transactions.write();
        let mut q = self.queue.write();

        if txs.contains_key(&hash) {
            return Err(MempoolError::DuplicateTransaction);
        }

        if txs.len() >= self.max_capacity {
            if let Some(oldest) = q.pop_front() {
                txs.remove(&oldest);
            }
        }

        txs.insert(hash, tx);
        q.push_back(hash);
        Ok(hash)
    }

    pub fn drain_batch(&self, max_count: usize) -> Vec<Transaction> {
        let mut txs = self.transactions.write();
        let mut q = self.queue.write();

        let mut batch = Vec::new();
        while let Some(hash) = q.pop_front() {
            if let Some(tx) = txs.remove(&hash) {
                batch.push(tx);
                if batch.len() >= max_count {
                    break;
                }
            }
        }
        batch
    }

    pub fn size(&self) -> usize {
        self.transactions.read().len()
    }
}
