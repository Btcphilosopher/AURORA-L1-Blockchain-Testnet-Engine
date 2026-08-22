use aurora_consensus::{ConsensusEngine, Vote, VoteType};
use aurora_crypto::Keypair;
use aurora_primitives::Hash;
use aurora_validator::{Validator, ValidatorSet};

#[test]
fn test_5_validator_consensus_and_supermajority() {
    let chain_id = "aurora-devnet";
    let mut engine = ConsensusEngine::new(chain_id);

    // Initialize 5 validators with varied stake weights
    let keypairs: Vec<Keypair> = (0..5).map(|_| Keypair::generate()).collect();
    let stakes = [100_000, 80_000, 75_000, 60_000, 50_000];

    let validators: Vec<Validator> = keypairs
        .iter()
        .zip(stakes.iter())
        .enumerate()
        .map(|(i, (kp, &stake))| Validator {
            moniker: format!("val-{}", i),
            identity_pubkey: kp.public_key(),
            vote_address: kp.address(),
            active_stake: stake * 1_000_000_000,
            commission_rate_bps: 500,
            is_active: true,
            is_slashed: false,
            uptime_percentage: 100.0,
            last_vote_slot: 0,
        })
        .collect();

    let val_set = ValidatorSet {
        epoch: 0,
        validators,
    };

    let target_block = Hash::new([7u8; 32]);
    let slot = 42;

    // First 2 validators vote (100k + 80k = 180k / 365k = 49.3% < 66.7%) -> Not finalized
    for i in 0..2 {
        let vote = Vote {
            slot,
            block_hash: target_block,
            vote_type: VoteType::Commit,
            validator_pubkey: keypairs[i].public_key(),
            signature: keypairs[i].sign(target_block.as_bytes()),
        };
        let is_finalized = engine.process_vote(vote, &val_set).unwrap();
        assert!(!is_finalized, "Should not finalize before 2/3 supermajority");
    }

    // 3rd and 4th validators vote (180k + 75k + 60k = 315k / 365k = 86.3% >= 66.7%) -> FINALIZED!
    let mut finalized = false;
    for i in 2..4 {
        let vote = Vote {
            slot,
            block_hash: target_block,
            vote_type: VoteType::Commit,
            validator_pubkey: keypairs[i].public_key(),
            signature: keypairs[i].sign(target_block.as_bytes()),
        };
        finalized = engine.process_vote(vote, &val_set).unwrap();
    }

    assert!(finalized, "Supermajority quorum reached! Block is FINALIZED");
}
