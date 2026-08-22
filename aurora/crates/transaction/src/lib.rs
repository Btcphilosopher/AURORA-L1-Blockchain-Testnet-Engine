use aurora_accounts::SYSTEM_PROGRAM_ID;
use aurora_crypto::{
    hash_blake3, verify_domain_signature, DOMAIN_TRANSACTION, Keypair,
};
use aurora_primitives::{Address, Hash, PublicKey, Signature, Sparks};
use serde::{Deserialize, Serialize};
use thiserror::Error;

#[derive(Error, Debug)]
pub enum TransactionError {
    #[error("Signature verification failed for signer {0}")]
    InvalidSignature(Address),
    #[error("Missing signature for signer {0}")]
    MissingSignature(Address),
    #[error("Expired recent blockhash: {0}")]
    ExpiredBlockhash(Hash),
    #[error("Insufficient fee payment")]
    InsufficientFee,
    #[error("Serialization failure")]
    SerializationError,
}

/// Native instruction operations
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum InstructionData {
    /// System Program: Transfer Sparks
    Transfer { recipient: Address, amount: Sparks },
    /// System Program: Create new account
    CreateAccount { new_address: Address, lamports: Sparks, space: u64, owner: Address },
    /// Stake Program: Create stake account
    CreateStakeAccount { stake_account: Address, amount: Sparks },
    /// Stake Program: Delegate stake to validator
    DelegateStake { stake_account: Address, validator_pubkey: PublicKey },
    /// Stake Program: Undelegate stake
    UndelegateStake { stake_account: Address },
    /// Stake Program: Withdraw unbonded stake
    WithdrawStake { stake_account: Address, destination: Address, amount: Sparks },
    /// Custom program execution
    Custom { program_id: Address, data: Vec<u8> },
}

/// Instruction targeted at a program
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Instruction {
    pub program_id: Address,
    pub accounts: Vec<Address>,
    pub data: InstructionData,
}

/// Explicit Access List declaring read/write dependencies for parallel execution
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct AccessList {
    pub read_accounts: Vec<Address>,
    pub write_accounts: Vec<Address>,
}

impl AccessList {
    pub fn new(read_accounts: Vec<Address>, write_accounts: Vec<Address>) -> Self {
        Self {
            read_accounts,
            write_accounts,
        }
    }

    /// Check if this transaction conflicts with another (overlapping writes or write/read)
    pub fn conflicts_with(&self, other: &AccessList) -> bool {
        for w1 in &self.write_accounts {
            if other.write_accounts.contains(w1) || other.read_accounts.contains(w1) {
                return true;
            }
        }
        for w2 in &other.write_accounts {
            if self.read_accounts.contains(w2) {
                return true;
            }
        }
        false
    }
}

/// Compact Transaction Message Payload
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct TransactionPayload {
    pub version: u8,
    pub chain_id: String,
    pub fee_payer: Address,
    pub base_fee: Sparks,
    pub priority_fee: Sparks,
    pub compute_unit_limit: u32,
    pub recent_block_hash: Hash,
    pub nonce: u64,
    pub access_list: AccessList,
    pub instructions: Vec<Instruction>,
}

/// Signed Transaction container
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Transaction {
    pub payload: TransactionPayload,
    pub signatures: Vec<Signature>,
    pub signers: Vec<PublicKey>,
}

impl Transaction {
    pub fn new_signed_transfer(
        sender_keypair: &Keypair,
        recipient: Address,
        amount: Sparks,
        recent_block_hash: Hash,
        nonce: u64,
        chain_id: &str,
        priority_fee: Sparks,
    ) -> Self {
        let sender_address = sender_keypair.address();
        let access_list = AccessList::new(
            vec![],
            vec![sender_address, recipient],
        );
        let instruction = Instruction {
            program_id: SYSTEM_PROGRAM_ID,
            accounts: vec![sender_address, recipient],
            data: InstructionData::Transfer { recipient, amount },
        };

        let payload = TransactionPayload {
            version: 1,
            chain_id: chain_id.to_string(),
            fee_payer: sender_address,
            base_fee: 5_000,
            priority_fee,
            compute_unit_limit: 100_000,
            recent_block_hash,
            nonce,
            access_list,
            instructions: vec![instruction],
        };

        let serialized = bincode::serialize(&payload).unwrap();
        let sig = sender_keypair.sign_domain(DOMAIN_TRANSACTION, chain_id, &serialized);

        Self {
            payload,
            signatures: vec![sig],
            signers: vec![sender_keypair.public_key()],
        }
    }

    pub fn hash(&self) -> Hash {
        let serialized = bincode::serialize(self).unwrap_or_default();
        hash_blake3(&serialized)
    }

    pub fn verify_signatures(&self) -> Result<(), TransactionError> {
        let serialized = bincode::serialize(&self.payload)
            .map_err(|_| TransactionError::SerializationError)?;

        for (pubkey, sig) in self.signers.iter().zip(self.signatures.iter()) {
            verify_domain_signature(
                pubkey,
                DOMAIN_TRANSACTION,
                &self.payload.chain_id,
                &serialized,
                sig,
            )
            .map_err(|_| TransactionError::InvalidSignature(pubkey.to_address()))?;
        }
        Ok(())
    }
}
