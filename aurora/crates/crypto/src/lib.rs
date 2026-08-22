use aurora_primitives::{Address, Hash, PublicKey, Signature};
use ed25519_dalek::{
    Signer, SigningKey, Verifier, VerifyingKey,
    Signature as DalekSignature,
};
use rand::rngs::OsRng;
use thiserror::Error;

/// Domain Separation Prefixes
pub const DOMAIN_TRANSACTION: &[u8; 32] = b"AURORA_L1_TRANSACTION_V1_______";
pub const DOMAIN_BLOCK:       &[u8; 32] = b"AURORA_L1_BLOCK_HEADER_V1______";
pub const DOMAIN_VOTE:        &[u8; 32] = b"AURORA_L1_CONSENSUS_VOTE_V1____";
pub const DOMAIN_STAKE:       &[u8; 32] = b"AURORA_L1_STAKE_DELEGATION_V1__";
pub const DOMAIN_SLASHING:    &[u8; 32] = b"AURORA_L1_EVIDENCE_SLASHING_V1_";

#[derive(Error, Debug)]
pub enum CryptoError {
    #[error("Invalid signature")]
    InvalidSignature,
    #[error("Invalid public key")]
    InvalidPublicKey,
    #[error("Key generation failed: {0}")]
    KeyGenError(String),
}

/// Compute BLAKE3 cryptographic hash
pub fn hash_blake3(data: &[u8]) -> Hash {
    let mut hasher = blake3::Hasher::new();
    hasher.update(data);
    let output = hasher.finalize();
    Hash(*output.as_bytes())
}

/// Compute domain-separated message hash
pub fn hash_domain_separated(domain: &[u8; 32], chain_id: &str, payload: &[u8]) -> Hash {
    let mut hasher = blake3::Hasher::new();
    hasher.update(domain);
    hasher.update(chain_id.as_bytes());
    hasher.update(&(payload.len() as u64).to_le_bytes());
    hasher.update(payload);
    let output = hasher.finalize();
    Hash(*output.as_bytes())
}

/// Keypair container for Ed25519 signing
pub struct Keypair {
    signing_key: SigningKey,
    verifying_key: VerifyingKey,
}

impl Keypair {
    pub fn generate() -> Self {
        let mut csprng = OsRng;
        let signing_key = SigningKey::generate(&mut csprng);
        let verifying_key = signing_key.verifying_key();
        Self {
            signing_key,
            verifying_key,
        }
    }

    pub fn from_secret_bytes(bytes: &[u8; 32]) -> Result<Self, CryptoError> {
        let signing_key = SigningKey::from_bytes(bytes);
        let verifying_key = signing_key.verifying_key();
        Ok(Self {
            signing_key,
            verifying_key,
        })
    }

    pub fn public_key(&self) -> PublicKey {
        PublicKey(self.verifying_key.to_bytes())
    }

    pub fn address(&self) -> Address {
        self.public_key().to_address()
    }

    pub fn sign(&self, message: &[u8]) -> Signature {
        let dalek_sig: DalekSignature = self.signing_key.sign(message);
        Signature(dalek_sig.to_bytes())
    }

    pub fn sign_domain(
        &self,
        domain: &[u8; 32],
        chain_id: &str,
        payload: &[u8],
    ) -> Signature {
        let digest = hash_domain_separated(domain, chain_id, payload);
        self.sign(digest.as_bytes())
    }

    pub fn secret_bytes(&self) -> [u8; 32] {
        self.signing_key.to_bytes()
    }
}

/// Verify Ed25519 signature
pub fn verify_signature(
    public_key: &PublicKey,
    message: &[u8],
    signature: &Signature,
) -> Result<(), CryptoError> {
    let verifying_key = VerifyingKey::from_bytes(public_key.as_bytes())
        .map_err(|_| CryptoError::InvalidPublicKey)?;
    let dalek_sig = DalekSignature::from_bytes(signature.as_bytes());
    verifying_key
        .verify(message, &dalek_sig)
        .map_err(|_| CryptoError::InvalidSignature)
}

/// Verify domain-separated signature
pub fn verify_domain_signature(
    public_key: &PublicKey,
    domain: &[u8; 32],
    chain_id: &str,
    payload: &[u8],
    signature: &Signature,
) -> Result<(), CryptoError> {
    let digest = hash_domain_separated(domain, chain_id, payload);
    verify_signature(public_key, digest.as_bytes(), signature)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_signature_roundtrip() {
        let keypair = Keypair::generate();
        let payload = b"Transfer 1000000000 Sparks to Bob";
        let sig = keypair.sign_domain(DOMAIN_TRANSACTION, "aurora-devnet", payload);
        let result = verify_domain_signature(
            &keypair.public_key(),
            DOMAIN_TRANSACTION,
            "aurora-devnet",
            payload,
            &sig,
        );
        assert!(result.is_ok());
    }
}
