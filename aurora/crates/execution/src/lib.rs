use aurora_accounts::{Account, AccountError, SYSTEM_PROGRAM_ID};
use aurora_crypto::hash_blake3;
use aurora_primitives::{Address, Hash, Sparks};
use aurora_state::StateDB;
use aurora_transaction::{InstructionData, Transaction, TransactionError};
use rayon::prelude::*;
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use thiserror::Error;

#[derive(Error, Debug)]
pub enum ExecutionError {
    #[error("Transaction validation failed: {0}")]
    TxError(#[from] TransactionError),
    #[error("Account mutation error: {0}")]
    AccError(#[from] AccountError),
    #[error("Execution compute limit exceeded: used {used}, max {limit}")]
    ComputeLimitExceeded { used: u32, limit: u32 },
    #[error("Invalid instruction data")]
    InvalidInstruction,
}

/// Execution Receipt for a committed transaction
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct TransactionReceipt {
    pub transaction_hash: Hash,
    pub success: bool,
    pub compute_units_consumed: u32,
    pub fee_deducted: Sparks,
    pub logs: Vec<String>,
    pub return_data: Vec<u8>,
}

impl TransactionReceipt {
    pub fn hash(&self) -> Hash {
        let serialized = bincode::serialize(self).unwrap_or_default();
        hash_blake3(&serialized)
    }
}

/// Parallel Execution Scheduler
pub struct ParallelExecutor;

impl ParallelExecutor {
    /// Schedule transactions into independent, non-conflicting execution batches (DAG topological tiers)
    pub fn schedule_batches(transactions: &[Transaction]) -> Vec<Vec<usize>> {
        let mut batches: Vec<Vec<usize>> = Vec::new();
        let mut scheduled_indices: HashSet<usize> = HashSet::new();

        while scheduled_indices.len() < transactions.len() {
            let mut current_batch: Vec<usize> = Vec::new();
            let mut batch_write_set: HashSet<Address> = HashSet::new();
            let mut batch_read_set: HashSet<Address> = HashSet::new();

            for (i, tx) in transactions.iter().enumerate() {
                if scheduled_indices.contains(&i) {
                    continue;
                }

                // Check conflict against already selected transactions in this batch
                let has_conflict = tx.payload.access_list.write_accounts.iter().any(|addr| {
                    batch_write_set.contains(addr) || batch_read_set.contains(addr)
                }) || tx.payload.access_list.read_accounts.iter().any(|addr| {
                    batch_write_set.contains(addr)
                });

                if !has_conflict {
                    current_batch.push(i);
                    for w in &tx.payload.access_list.write_accounts {
                        batch_write_set.insert(*w);
                    }
                    for r in &tx.payload.access_list.read_accounts {
                        batch_read_set.insert(*r);
                    }
                }
            }

            if current_batch.is_empty() {
                // Force progress by single serialization if all remaining conflict
                for (i, _) in transactions.iter().enumerate() {
                    if !scheduled_indices.contains(&i) {
                        current_batch.push(i);
                        break;
                    }
                }
            }

            for idx in &current_batch {
                scheduled_indices.insert(*idx);
            }
            batches.push(current_batch);
        }

        batches
    }

    /// Execute an entire block of transactions with deterministic parallel batching
    pub fn execute_block(
        state_db: &StateDB,
        transactions: &[Transaction],
    ) -> (Vec<TransactionReceipt>, Hash) {
        let batches = Self::schedule_batches(transactions);
        let mut receipts: Vec<TransactionReceipt> = Vec::with_capacity(transactions.len());

        for batch in batches {
            // Execute independent transactions in parallel using Rayon
            let batch_results: Vec<TransactionReceipt> = batch
                .into_par_iter()
                .map(|tx_idx| {
                    let tx = &transactions[tx_idx];
                    Self::execute_single_transaction(state_db, tx)
                })
                .collect();

            receipts.extend(batch_results);
        }

        let state_root = state_db.calculate_state_root();
        (receipts, state_root)
    }

    /// Execute a single transaction and apply atomic state changes
    pub fn execute_single_transaction(
        state_db: &StateDB,
        tx: &Transaction,
    ) -> TransactionReceipt {
        let tx_hash = tx.hash();
        let mut logs = Vec::new();

        // 1. Verify Signatures
        if let Err(e) = tx.verify_signatures() {
            return TransactionReceipt {
                transaction_hash: tx_hash,
                success: false,
                compute_units_consumed: 1000,
                fee_deducted: tx.payload.base_fee,
                logs: vec![format!("Signature failure: {}", e)],
                return_data: Vec::new(),
            };
        }

        // 2. Fetch Fee Payer
        let mut fee_payer = match state_db.get_account(&tx.payload.fee_payer) {
            Some(acc) => acc,
            None => {
                return TransactionReceipt {
                    transaction_hash: tx_hash,
                    success: false,
                    compute_units_consumed: 1000,
                    fee_deducted: 0,
                    logs: vec!["Fee payer account does not exist".into()],
                    return_data: Vec::new(),
                };
            }
        };

        let total_fee = tx.payload.base_fee.saturating_add(tx.payload.priority_fee);
        if let Err(e) = fee_payer.debit(total_fee) {
            return TransactionReceipt {
                transaction_hash: tx_hash,
                success: false,
                compute_units_consumed: 1000,
                fee_deducted: 0,
                logs: vec![format!("Cannot pay gas fee: {}", e)],
                return_data: Vec::new(),
            };
        }
        fee_payer.increment_nonce();
        state_db.set_account(fee_payer);

        // 3. Execute Instructions
        let mut total_compute = 5000;
        let mut is_success = true;

        for (ix_idx, ix) in tx.payload.instructions.iter().enumerate() {
            if ix.program_id == SYSTEM_PROGRAM_ID {
                match &ix.data {
                    InstructionData::Transfer { recipient, amount } => {
                        let sender_addr = tx.payload.fee_payer;
                        let mut sender = state_db.get_account(&sender_addr).unwrap();
                        let mut receiver = state_db.get_account(recipient).unwrap_or_else(|| {
                            Account::new_user_account(*recipient, 0)
                        });

                        if let Err(e) = sender.debit(*amount) {
                            logs.push(format!("Instruction {} failed: {}", ix_idx, e));
                            is_success = false;
                            break;
                        }

                        receiver.credit(*amount);
                        state_db.set_account(sender);
                        state_db.set_account(receiver);
                        total_compute += 12_000;
                        logs.push(format!("Transfer {} Sparks to {}", amount, recipient.to_aura_string()));
                    }
                    InstructionData::CreateAccount { new_address, lamports, owner, .. } => {
                        let mut sender = state_db.get_account(&tx.payload.fee_payer).unwrap();
                        if let Err(e) = sender.debit(*lamports) {
                            logs.push(format!("CreateAccount failed: {}", e));
                            is_success = false;
                            break;
                        }
                        let mut new_acc = Account::new_user_account(*new_address, *lamports);
                        new_acc.owner = *owner;
                        state_db.set_account(sender);
                        state_db.set_account(new_acc);
                        total_compute += 25_000;
                        logs.push(format!("Created account {}", new_address.to_aura_string()));
                    }
                    _ => {
                        logs.push("Unsupported system instruction".into());
                        is_success = false;
                        break;
                    }
                }
            }
        }

        TransactionReceipt {
            transaction_hash: tx_hash,
            success: is_success,
            compute_units_consumed: total_compute,
            fee_deducted: total_fee,
            logs,
            return_data: Vec::new(),
        }
    }
}
