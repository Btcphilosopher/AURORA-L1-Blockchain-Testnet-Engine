use aurora_crypto::hash_blake3;
use aurora_primitives::{Address, Hash, Sparks};
use serde::{Deserialize, Serialize};
use thiserror::Error;

/// Well-known Native Program Addresses
pub const SYSTEM_PROGRAM_ID: Address = Address([
    0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1,
]);
pub const STAKE_PROGRAM_ID: Address = Address([
    0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2,
]);
pub const VOTE_PROGRAM_ID: Address = Address([
    0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3,
]);
pub const TOKEN_PROGRAM_ID: Address = Address([
    0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 4,
]);

#[derive(Error, Debug)]
pub enum AccountError {
    #[error("Insufficient balance: needed {needed} Sparks, had {available} Sparks")]
    InsufficientBalance { needed: Sparks, available: Sparks },
    #[error("Invalid nonce: expected {expected}, got {actual}")]
    InvalidNonce { expected: u64, actual: u64 },
    #[error("Unauthorized owner: expected {expected}, got {actual}")]
    UnauthorizedOwner { expected: Address, actual: Address },
    #[error("Account not found: {0}")]
    AccountNotFound(Address),
    #[error("Account already exists: {0}")]
    AccountAlreadyExists(Address),
}

/// Core Account state record
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Account {
    pub address: Address,
    pub balance: Sparks,
    pub owner: Address,
    pub executable: bool,
    pub nonce: u64,
    pub data: Vec<u8>,
    pub rent_epoch: u64,
}

impl Account {
    pub fn new_user_account(address: Address, initial_balance: Sparks) -> Self {
        Self {
            address,
            balance: initial_balance,
            owner: SYSTEM_PROGRAM_ID,
            executable: false,
            nonce: 0,
            data: Vec::new(),
            rent_epoch: 0,
        }
    }

    pub fn new_program(address: Address, bytecode: Vec<u8>) -> Self {
        Self {
            address,
            balance: 0,
            owner: SYSTEM_PROGRAM_ID,
            executable: true,
            nonce: 0,
            data: bytecode,
            rent_epoch: 0,
        }
    }

    pub fn hash(&self) -> Hash {
        let serialized = bincode::serialize(self).unwrap_or_default();
        hash_blake3(&serialized)
    }

    pub fn debit(&mut self, amount: Sparks) -> Result<(), AccountError> {
        if self.balance < amount {
            return Err(AccountError::InsufficientBalance {
                needed: amount,
                available: self.balance,
            });
        }
        self.balance -= amount;
        Ok(())
    }

    pub fn credit(&mut self, amount: Sparks) {
        self.balance = self.balance.saturating_add(amount);
    }

    pub fn increment_nonce(&mut self) {
        self.nonce = self.nonce.saturating_add(1);
    }
}
