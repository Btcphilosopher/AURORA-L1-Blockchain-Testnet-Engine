//! Benchmark test suite for Aurora L1 parallel execution and signature verification

use aurora_crypto::{Keypair, DOMAIN_TRANSACTION};
use aurora_execution::ParallelExecutor;
use aurora_primitives::Sparks;
use aurora_state::StateDB;
use aurora_transaction::Transaction;
use std::time::Instant;

fn main() {
    println!("⚡ Running Aurora L1 Benchmarks...");

    let chain_id = "aurora-devnet";
    let state_db = StateDB::new();

    // Benchmark 1: Parallel Signature Verification & DAG Scheduling
    let count = 5_000;
    println!("📊 Generating {} synthetic signed transactions...", count);

    let start_gen = Instant::now();
    let mut txs = Vec::with_capacity(count);

    for i in 0..count {
        let sender = Keypair::generate();
        let receiver = Keypair::generate();
        let tx = Transaction::new_signed_transfer(
            &sender,
            receiver.address(),
            100_000,
            aurora_primitives::Hash::new([1u8; 32]),
            i as u64,
            chain_id,
            10,
        );
        txs.push(tx);
    }
    println!("⏱️  Generated in {:?}", start_gen.elapsed());

    let start_exec = Instant::now();
    let (receipts, state_root) = ParallelExecutor::execute_block(&state_db, &txs);
    let duration = start_exec.elapsed();

    let tps = (count as f64) / duration.as_secs_f64();
    println!("✅ Executed {} txs in {:?}", receipts.len(), duration);
    println!("🚀 Parallel Execution Throughput: {:.2} TPS", tps);
    println!("🔒 Resulting State Root: {}", state_root.to_hex());
}
