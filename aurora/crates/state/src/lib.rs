use aurora_accounts::Account;
use aurora_crypto::hash_blake3;
use aurora_primitives::{Address, Hash, StateRoot};
use dashmap::DashMap;
use std::sync::Arc;

/// In-Memory / Cached Authenticated State Database
#[derive(Clone, Default)]
pub struct StateDB {
    accounts: Arc<DashMap<Address, Account>>,
}

impl StateDB {
    pub fn new() -> Self {
        Self {
            accounts: Arc::new(DashMap::new()),
        }
    }

    pub fn get_account(&self, address: &Address) -> Option<Account> {
        self.accounts.get(address).map(|acc| acc.clone())
    }

    pub fn set_account(&self, account: Account) {
        self.accounts.insert(account.address, account);
    }

    pub fn remove_account(&self, address: &Address) {
        self.accounts.remove(address);
    }

    pub fn all_accounts(&self) -> Vec<Account> {
        self.accounts.iter().map(|entry| entry.value().clone()).collect()
    }

    /// Compute deterministic Merkle Root over all accounts
    pub fn calculate_state_root(&self) -> StateRoot {
        let mut sorted_entries: Vec<(Address, Hash)> = self
            .accounts
            .iter()
            .map(|entry| (entry.key().clone(), entry.value().hash()))
            .collect();

        // Deterministic sorting by address bytes
        sorted_entries.sort_by(|a, b| a.0.as_bytes().cmp(b.0.as_bytes()));

        if sorted_entries.is_empty() {
            return Hash::ZERO;
        }

        let mut leaf_hashes: Vec<Hash> = sorted_entries
            .into_iter()
            .map(|(addr, acc_hash)| {
                let mut leaf_data = Vec::with_capacity(64);
                leaf_data.extend_from_slice(addr.as_bytes());
                leaf_data.extend_from_slice(acc_hash.as_bytes());
                hash_blake3(&leaf_data)
            })
            .collect();

        // Merkle Tree Reduction
        while leaf_hashes.len() > 1 {
            let mut next_level = Vec::with_capacity((leaf_hashes.len() + 1) / 2);
            for chunk in leaf_hashes.chunks(2) {
                if chunk.len() == 2 {
                    let mut combined = [0u8; 64];
                    combined[0..32].copy_from_slice(chunk[0].as_bytes());
                    combined[32..64].copy_from_slice(chunk[1].as_bytes());
                    next_level.push(hash_blake3(&combined));
                } else {
                    next_level.push(chunk[0]);
                }
            }
            leaf_hashes = next_level;
        }

        leaf_hashes[0]
    }
}
