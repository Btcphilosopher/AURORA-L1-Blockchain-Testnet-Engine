use aurora_block_production::Block;
use aurora_consensus::Vote;
use aurora_transaction::Transaction;
use serde::{Deserialize, Serialize};

/// Wire messages exchanged across Aurora P2P gossip mesh
#[derive(Clone, Debug, Serialize, Deserialize)]
pub enum NetworkMessage {
    /// Broadcast a newly produced block
    NewBlock(Block),
    /// Broadcast a signed transaction into validator mempools
    NewTransaction(Transaction),
    /// Broadcast a consensus vote
    NewVote(Vote),
    /// Peer heartbeat & status ping
    StatusPing {
        chain_id: String,
        latest_slot: u64,
        peer_id: String,
    },
}
