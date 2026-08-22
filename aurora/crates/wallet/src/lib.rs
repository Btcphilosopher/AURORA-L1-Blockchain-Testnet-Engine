use aurora_crypto::Keypair;
use aurora_primitives::{Address, Hash, Sparks};
use aurora_transaction::Transaction;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::Path;
use thiserror::Error;

#[derive(Error, Debug)]
pub enum WalletError {
    #[error("I/O error: {0}")]
    Io(#[from] std::io::Error),
    #[error("JSON serialization error: {0}")]
    Json(#[from] serde_json::Error),
    #[error("Invalid secret key format")]
    InvalidKey,
}

#[derive(Serialize, Deserialize)]
pub struct StoredKeypair {
    pub address: String,
    pub public_key: String,
    pub secret_bytes_hex: String,
}

pub struct Wallet {
    keypair: Keypair,
}

impl Wallet {
    pub fn generate_new() -> Self {
        Self {
            keypair: Keypair::generate(),
        }
    }

    pub fn address(&self) -> Address {
        self.keypair.address()
    }

    pub fn save_to_file<P: AsRef<Path>>(&self, path: P) -> Result<(), WalletError> {
        let stored = StoredKeypair {
            address: self.keypair.address().to_aura_string(),
            public_key: self.keypair.public_key().to_string(),
            secret_bytes_hex: hex::encode(self.keypair.secret_bytes()),
        };
        let content = serde_json::to_string_pretty(&stored)?;
        fs::write(path, content)?;
        Ok(())
    }

    pub fn load_from_file<P: AsRef<Path>>(path: P) -> Result<Self, WalletError> {
        let content = fs::read_to_string(path)?;
        let stored: StoredKeypair = serde_json::from_str(&content)?;
        let secret_bytes = hex::decode(stored.secret_bytes_hex)
            .map_err(|_| WalletError::InvalidKey)?;
        let mut arr = [0u8; 32];
        arr.copy_from_slice(&secret_bytes);
        let keypair = Keypair::from_secret_bytes(&arr).map_err(|_| WalletError::InvalidKey)?;
        Ok(Self { keypair })
    }

    pub fn create_signed_transfer(
        &self,
        recipient: Address,
        amount_sparks: Sparks,
        recent_blockhash: Hash,
        nonce: u64,
        chain_id: &str,
        priority_fee: Sparks,
    ) -> Transaction {
        Transaction::new_signed_transfer(
            &self.keypair,
            recipient,
            amount_sparks,
            recent_blockhash,
            nonce,
            chain_id,
            priority_fee,
        )
    }
}
