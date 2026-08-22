use serde::{Deserialize, Serialize};
use std::fmt;
use thiserror::Error;

/// Slot identifier (monotonic counter of 400ms protocol ticks)
pub type Slot = u64;

/// Epoch identifier (group of slots, e.g., 432,000 slots on mainnet)
pub type Epoch = u64;

/// Native token base sub-unit (1 AURA = 10^9 Sparks / Base Units)
pub type Sparks = u64;

/// 32-byte cryptographic hash identifier
#[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Default, Serialize, Deserialize)]
pub struct Hash(pub [u8; 32]);

impl Hash {
    pub const ZERO: Hash = Hash([0u8; 32]);

    pub fn new(bytes: [u8; 32]) -> Self {
        Hash(bytes)
    }

    pub fn from_slice(slice: &[u8]) -> Result<Self, PrimitiveError> {
        if slice.len() != 32 {
            return Err(PrimitiveError::InvalidHashLength(slice.len()));
        }
        let mut arr = [0u8; 32];
        arr.copy_from_slice(slice);
        Ok(Hash(arr))
    }

    pub fn as_bytes(&self) -> &[u8; 32] {
        &self.0
    }

    pub fn to_hex(&self) -> String {
        hex::encode(self.0)
    }
}

impl fmt::Debug for Hash {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "0x{}", hex::encode(&self.0[0..8]))
    }
}

impl fmt::Display for Hash {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "0x{}", hex::encode(self.0))
    }
}

/// 32-byte Public Key representation
#[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Default, Serialize, Deserialize)]
pub struct PublicKey(pub [u8; 32]);

impl PublicKey {
    pub fn new(bytes: [u8; 32]) -> Self {
        PublicKey(bytes)
    }

    pub fn as_bytes(&self) -> &[u8; 32] {
        &self.0
    }

    pub fn to_address(&self) -> Address {
        Address(self.0)
    }
}

impl fmt::Debug for PublicKey {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "PubKey(0x{})", hex::encode(&self.0[0..6]))
    }
}

impl fmt::Display for PublicKey {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "0x{}", hex::encode(self.0))
    }
}

/// 32-byte Account Address with `aura1...` bech32/base58 formatting
#[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Default, Serialize, Deserialize)]
pub struct Address(pub [u8; 32]);

impl Address {
    pub const ZERO: Address = Address([0u8; 32]);

    pub fn new(bytes: [u8; 32]) -> Self {
        Address(bytes)
    }

    pub fn as_bytes(&self) -> &[u8; 32] {
        &self.0
    }

    pub fn to_aura_string(&self) -> String {
        format!("aura1{}", bs58::encode(&self.0).into_string())
    }

    pub fn from_aura_string(s: &str) -> Result<Self, PrimitiveError> {
        let stripped = s.strip_prefix("aura1").unwrap_or(s);
        let decoded = bs58::decode(stripped)
            .into_vec()
            .map_err(|_| PrimitiveError::InvalidAddressEncoding)?;
        if decoded.len() != 32 {
            return Err(PrimitiveError::InvalidAddressLength(decoded.len()));
        }
        let mut arr = [0u8; 32];
        arr.copy_from_slice(&decoded);
        Ok(Address(arr))
    }
}

impl fmt::Debug for Address {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "Address({})", self.to_aura_string())
    }
}

impl fmt::Display for Address {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}", self.to_aura_string())
    }
}

/// 64-byte Ed25519 Cryptographic Signature
#[derive(Clone, Copy, PartialEq, Eq, Hash, Default, Serialize, Deserialize)]
pub struct Signature(pub [u8; 64]);

impl Signature {
    pub fn new(bytes: [u8; 64]) -> Self {
        Signature(bytes)
    }

    pub fn as_bytes(&self) -> &[u8; 64] {
        &self.0
    }

    pub fn to_hex(&self) -> String {
        hex::encode(self.0)
    }
}

impl fmt::Debug for Signature {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "Sig(0x{})", hex::encode(&self.0[0..8]))
    }
}

impl fmt::Display for Signature {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "0x{}", hex::encode(self.0))
    }
}

/// State Root Merkle Commitment
pub type StateRoot = Hash;

/// Transaction Root Merkle Commitment
pub type TransactionRoot = Hash;

/// Execution Receipt Root Merkle Commitment
pub type ReceiptRoot = Hash;

/// Protocol Errors
#[derive(Error, Debug)]
pub enum PrimitiveError {
    #[error("Invalid hash length: expected 32, got {0}")]
    InvalidHashLength(usize),
    #[error("Invalid address length: expected 32, got {0}")]
    InvalidAddressLength(usize),
    #[error("Invalid address encoding")]
    InvalidAddressEncoding,
    #[error("Serialization failure: {0}")]
    Serialization(String),
}
