use anyhow::Result;
use aurora_block_production::Block;
use aurora_consensus::{ConsensusEngine, Vote, VoteType};
use aurora_core::{SequentialClock, SLOT_DURATION_MS};
use aurora_crypto::Keypair;
use aurora_genesis::{GenesisConfig, GenesisGenerator};
use aurora_mempool::Mempool;
use aurora_primitives::{Hash, Slot};
use aurora_validator::ValidatorSet;
use clap::Parser;
use std::path::PathBuf;
use std::sync::Arc;
use std::time::Duration;
use tracing::{error, info, warn};

#[derive(Parser, Debug)]
#[command(name = "aurora-node")]
#[command(about = "Aurora L1 Validator Node", long_about = None)]
struct NodeArgs {
    #[arg(short, long, default_value = "configs/validator1.toml")]
    config: PathBuf,
    #[arg(short, long, default_value = "./data/val1")]
    data_dir: PathBuf,
}

#[tokio::main]
async fn main() -> Result<()> {
    tracing_subscriber::fmt::init();
    let args = NodeArgs::parse();

    info!("🌌 Initializing Aurora L1 Validator Node...");
    info!("📂 Config path: {:?}", args.config);
    info!("💾 Data directory: {:?}", args.data_dir);

    let validator_keypair = Keypair::generate();
    info!(
        "🛡️  Validator Identity: {}",
        validator_keypair.address().to_aura_string()
    );

    let genesis_raw = include_str!("../../configs/genesis.json");
    let genesis_cfg: GenesisConfig = serde_json::from_str(genesis_raw)?;
    let (genesis_block, state_db, validator_set) = GenesisGenerator::build(&genesis_cfg);

    info!(
        "⛓️  Genesis Block sealed: Hash={}, StateRoot={}",
        genesis_block.hash().to_hex(),
        genesis_block.header.state_root.to_hex()
    );

    let mempool = Mempool::new(100_000);
    let mut consensus = ConsensusEngine::new(&genesis_cfg.chain_id);
    let mut clock = SequentialClock::new(genesis_block.hash());
    let mut current_slot: Slot = 0;
    let mut last_block_hash = genesis_block.hash();

    info!("🚀 Aurora consensus loop starting @ 400ms target slot duration...");

    let mut interval = tokio::time::interval(Duration::from_millis(SLOT_DURATION_MS));

    loop {
        interval.tick().await;
        current_slot += 1;

        // 1. Advance Verifiable Sequential Clock
        let tick_hash = clock.tick(12_500);

        // 2. Check if this node is elected leader for current slot
        let leader_pubkey = validator_set
            .get_leader_for_slot(current_slot, genesis_block.hash())
            .unwrap_or(validator_keypair.public_key());

        let is_leader = leader_pubkey == validator_keypair.public_key();

        if is_leader {
            info!(
                "👑 [Slot {}] We are LEAD PROPOSER! Producing block...",
                current_slot
            );
            let txs = mempool.drain_batch(5000);
            let (block, receipts) = Block::produce_block(
                &validator_keypair,
                &genesis_cfg.chain_id,
                current_slot,
                last_block_hash,
                &state_db,
                txs,
                clock.sequence,
            );

            last_block_hash = block.hash();
            info!(
                "📦 Block #{} produced: Hash={}, Txs={}, StateRoot={}",
                current_slot,
                last_block_hash.to_hex(),
                block.transactions.len(),
                block.header.state_root.to_hex()
            );
        } else {
            // Validator mode: verify ticks & simulate BFT vote
            let vote = Vote {
                slot: current_slot,
                block_hash: last_block_hash,
                vote_type: VoteType::Commit,
                validator_pubkey: validator_keypair.public_key(),
                signature: validator_keypair.sign(last_block_hash.as_bytes()),
            };

            if let Ok(finalized) = consensus.process_vote(vote, &validator_set) {
                if finalized {
                    info!("🔒 Slot {} achieved Supermajority FINALITY!", current_slot);
                }
            }
        }
    }
}
