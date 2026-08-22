use aurora_accounts::{Account, SYSTEM_PROGRAM_ID};
use aurora_block_production::{Block, BlockHeader};
use aurora_crypto::hash_blake3;
use aurora_primitives::{Address, Hash, PublicKey, Signature, Sparks};
use aurora_state::StateDB;
use aurora_validator::{Validator, ValidatorSet};
use serde::{Deserialize, Serialize};

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct GenesisAccountConfig {
    pub address: String,
    pub balance_sparks: Sparks,
    pub owner: String,
    pub nonce: u64,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct GenesisValidatorConfig {
    pub moniker: String,
    pub pubkey: String,
    pub stake_sparks: Sparks,
    pub commission_rate_bps: u16,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct GenesisConfig {
    pub chain_id: String,
    pub protocol_version: u32,
    pub slot_duration_ms: u64,
    pub epoch_length_slots: u64,
    pub initial_supply_sparks: Sparks,
    pub min_validator_stake_sparks: Sparks,
    pub initial_inflation_rate_bps: u16,
    pub base_fee_sparks: Sparks,
    pub compute_unit_cost_sparks: Sparks,
    pub treasury_address: String,
    pub initial_accounts: Vec<GenesisAccountConfig>,
    pub genesis_validators: Vec<GenesisValidatorConfig>,
}

/// Genesis generator providing deterministic genesis block and initial state
pub struct GenesisGenerator;

impl GenesisGenerator {
    pub fn build(config: &GenesisConfig) -> (Block, StateDB, ValidatorSet) {
        let state_db = StateDB::new();

        // 1. Initialize Genesis Accounts
        for acc_cfg in &config.initial_accounts {
            if let Ok(addr) = Address::from_aura_string(&acc_cfg.address) {
                let owner = Address::from_aura_string(&acc_cfg.owner).unwrap_or(SYSTEM_PROGRAM_ID);
                let mut acc = Account::new_user_account(addr, acc_cfg.balance_sparks);
                acc.owner = owner;
                acc.nonce = acc_cfg.nonce;
                state_db.set_account(acc);
            }
        }

        // 2. Initialize Genesis Validators
        let mut validators = Vec::new();
        for val_cfg in &config.genesis_validators {
            let pubkey = PublicKey::new([0u8; 32]); // Simplified placeholder
            let val = Validator {
                moniker: val_cfg.moniker.clone(),
                identity_pubkey: pubkey,
                vote_address: pubkey.to_address(),
                active_stake: val_cfg.stake_sparks,
                commission_rate_bps: val_cfg.commission_rate_bps,
                is_active: true,
                is_slashed: false,
                uptime_percentage: 100.0,
                last_vote_slot: 0,
            };
            validators.push(val);
        }

        let validator_set = ValidatorSet {
            epoch: 0,
            validators,
        };

        let state_root = state_db.calculate_state_root();

        // 3. Build Deterministic Genesis Block 0
        let header = BlockHeader {
            version: config.protocol_version,
            chain_id: config.chain_id.clone(),
            slot: 0,
            parent_hash: Hash::ZERO,
            state_root,
            transaction_root: Hash::ZERO,
            receipt_root: Hash::ZERO,
            leader: PublicKey::default(),
            timestamp_ms: 0,
            clock_sequence: 0,
        };

        let genesis_block = Block {
            header,
            transactions: Vec::new(),
            votes: Vec::new(),
            signature: Signature::default(),
        };

        (genesis_block, state_db, validator_set)
    }
}
