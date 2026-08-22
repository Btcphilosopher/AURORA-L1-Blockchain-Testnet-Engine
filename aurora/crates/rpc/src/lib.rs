use aurora_accounts::Account;
use aurora_block_production::Block;
use aurora_mempool::Mempool;
use aurora_primitives::{Address, Hash, Slot, Sparks};
use aurora_state::StateDB;
use aurora_transaction::Transaction;
use aurora_validator::ValidatorSet;
use serde::{Deserialize, Serialize};

/// Standard JSON-RPC 2.0 Request
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct JsonRpcRequest {
    pub jsonrpc: String,
    pub method: String,
    pub params: serde_json::Value,
    pub id: u64,
}

/// Standard JSON-RPC 2.0 Response
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct JsonRpcResponse {
    pub jsonrpc: String,
    pub result: Option<serde_json::Value>,
    pub error: Option<JsonRpcError>,
    pub id: u64,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct JsonRpcError {
    pub code: i32,
    pub message: String,
}

/// RPC Service dispatching queries across state, mempool, and consensus
pub struct RpcService {
    pub state_db: StateDB,
    pub mempool: Mempool,
    pub validator_set: ValidatorSet,
}

impl RpcService {
    pub fn new(state_db: StateDB, mempool: Mempool, validator_set: ValidatorSet) -> Self {
        Self {
            state_db,
            mempool,
            validator_set,
        }
    }

    pub fn get_balance(&self, address: &Address) -> Sparks {
        self.state_db.get_account(address).map(|a| a.balance).unwrap_or(0)
    }

    pub fn get_account(&self, address: &Address) -> Option<Account> {
        self.state_db.get_account(address)
    }

    pub fn send_transaction(&self, tx: Transaction) -> Result<Hash, String> {
        self.mempool.insert(tx).map_err(|e| e.to_string())
    }
}
