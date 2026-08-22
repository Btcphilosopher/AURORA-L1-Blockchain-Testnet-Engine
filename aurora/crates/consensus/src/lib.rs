use aurora_crypto::{hash_blake3, verify_domain_signature, DOMAIN_VOTE};
use aurora_primitives::{Hash, PublicKey, Signature, Slot, Sparks};
use aurora_validator::ValidatorSet;
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use thiserror::Error;

#[derive(Error, Debug)]
pub enum ConsensusError {
    #[error("Invalid vote signature from validator {0}")]
    InvalidVoteSignature(PublicKey),
    #[error("Double vote detected: validator {0} voted multiple times at slot {1}")]
    DoubleVoteEquivocation(PublicKey, Slot),
    #[error("Quorum not reached: got {actual} stake, needed {required} stake")]
    QuorumNotReached { actual: Sparks, required: Sparks },
    #[error("Invalid block proposal")]
    InvalidBlockProposal,
}

/// Consensus Vote Stage
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum VoteType {
    Prevote,
    Commit,
}

/// Cryptographically signed validator vote
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Vote {
    pub slot: Slot,
    pub block_hash: Hash,
    pub vote_type: VoteType,
    pub validator_pubkey: PublicKey,
    pub signature: Signature,
}

impl Vote {
    pub fn verify(&self, chain_id: &str) -> Result<(), ConsensusError> {
        let mut payload = Vec::with_capacity(48);
        payload.extend_from_slice(&self.slot.to_le_bytes());
        payload.extend_from_slice(self.block_hash.as_bytes());
        payload.push(match self.vote_type {
            VoteType::Prevote => 0,
            VoteType::Commit => 1,
        });

        verify_domain_signature(
            &self.validator_pubkey,
            DOMAIN_VOTE,
            chain_id,
            &payload,
            &self.signature,
        )
        .map_err(|_| ConsensusError::InvalidVoteSignature(self.validator_pubkey))
    }
}

/// BFT Consensus Engine
pub struct ConsensusEngine {
    pub chain_id: String,
    pub current_slot: Slot,
    pub votes_by_slot: HashMap<Slot, Vec<Vote>>,
}

impl ConsensusEngine {
    pub fn new(chain_id: &str) -> Self {
        Self {
            chain_id: chain_id.to_string(),
            current_slot: 0,
            votes_by_slot: HashMap::new(),
        }
    }

    /// Add and verify incoming validator vote
    pub fn process_vote(
        &mut self,
        vote: Vote,
        validator_set: &ValidatorSet,
    ) -> Result<bool, ConsensusError> {
        vote.verify(&self.chain_id)?;

        let slot_votes = self.votes_by_slot.entry(vote.slot).or_default();

        // Check for double voting / equivocation
        for existing in slot_votes.iter() {
            if existing.validator_pubkey == vote.validator_pubkey
                && existing.vote_type == vote.vote_type
                && existing.block_hash != vote.block_hash
            {
                return Err(ConsensusError::DoubleVoteEquivocation(
                    vote.validator_pubkey,
                    vote.slot,
                ));
            }
        }

        slot_votes.push(vote.clone());

        // Check if block reached supermajority (> 2/3 active stake)
        let mut total_voted_stake: Sparks = 0;
        let mut counted_validators: HashSet<PublicKey> = HashSet::new();

        for v in slot_votes.iter() {
            if v.block_hash == vote.block_hash && v.vote_type == VoteType::Commit {
                if !counted_validators.contains(&v.validator_pubkey) {
                    if let Some(val) = validator_set
                        .validators
                        .iter()
                        .find(|x| x.identity_pubkey == v.validator_pubkey)
                    {
                        total_voted_stake += val.active_stake;
                        counted_validators.insert(v.validator_pubkey);
                    }
                }
            }
        }

        let supermajority = validator_set.supermajority_threshold();
        Ok(total_voted_stake >= supermajority)
    }
}
