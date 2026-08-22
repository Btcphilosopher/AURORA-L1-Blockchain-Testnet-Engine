use aurora_consensus::{ConsensusEngine, ConsensusError, Vote, VoteType};
use aurora_crypto::Keypair;
use aurora_primitives::Hash;
use aurora_validator::{Validator, ValidatorSet};

#[test]
fn test_adversarial_double_voting_equivocation_detection() {
    let chain_id = "aurora-devnet";
    let mut engine = ConsensusEngine::new(chain_id);

    let malicious_keypair = Keypair::generate();
    let val_set = ValidatorSet {
        epoch: 0,
        validators: vec![Validator {
            moniker: "byzantine-node".into(),
            identity_pubkey: malicious_keypair.public_key(),
            vote_address: malicious_keypair.address(),
            active_stake: 100_000_000_000_000,
            commission_rate_bps: 0,
            is_active: true,
            is_slashed: false,
            uptime_percentage: 100.0,
            last_vote_slot: 0,
        }],
    };

    let slot = 10;
    let block_a = Hash::new([1u8; 32]);
    let block_b = Hash::new([2u8; 32]);

    // Vote 1 for Block A
    let vote_a = Vote {
        slot,
        block_hash: block_a,
        vote_type: VoteType::Commit,
        validator_pubkey: malicious_keypair.public_key(),
        signature: malicious_keypair.sign(block_a.as_bytes()),
    };
    assert!(engine.process_vote(vote_a, &val_set).is_ok());

    // Conflicting Vote 2 for Block B at same slot height -> MUST ERROR with DoubleVoteEquivocation!
    let vote_b = Vote {
        slot,
        block_hash: block_b,
        vote_type: VoteType::Commit,
        validator_pubkey: malicious_keypair.public_key(),
        signature: malicious_keypair.sign(block_b.as_bytes()),
    };

    let result = engine.process_vote(vote_b, &val_set);
    assert!(matches!(result, Err(ConsensusError::DoubleVoteEquivocation(_, _))));
}
