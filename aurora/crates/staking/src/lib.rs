use aurora_primitives::{Address, Epoch, PublicKey, Sparks};
use serde::{Deserialize, Serialize};
use thiserror::Error;

#[derive(Error, Debug)]
pub enum StakingError {
    #[error("Stake amount below minimum required: {0} Sparks")]
    BelowMinimumStake(Sparks),
    #[error("Stake account currently active; must undelegate before withdrawing")]
    StakeIsActive,
    #[error("Cooldown period not elapsed: current epoch {current}, unbonded at {unbonded}")]
    CooldownNotElapsed { current: Epoch, unbonded: Epoch },
}

/// Stake Account Status
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum StakeState {
    Uninitialized,
    Activating { activation_epoch: Epoch },
    Active,
    Deactivating { deactivation_epoch: Epoch },
    Inactive,
}

/// Stake Account Record
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct StakeAccount {
    pub stake_address: Address,
    pub staker: Address,
    pub amount: Sparks,
    pub delegated_validator: Option<PublicKey>,
    pub state: StakeState,
    pub rewards_accumulated: Sparks,
}

impl StakeAccount {
    pub fn new(stake_address: Address, staker: Address, amount: Sparks) -> Self {
        Self {
            stake_address,
            staker,
            amount,
            delegated_validator: None,
            state: StakeState::Uninitialized,
            rewards_accumulated: 0,
        }
    }

    pub fn delegate(&mut self, validator: PublicKey, current_epoch: Epoch) {
        self.delegated_validator = Some(validator);
        self.state = StakeState::Activating {
            activation_epoch: current_epoch + 1,
        };
    }

    pub fn undelegate(&mut self, current_epoch: Epoch) {
        self.state = StakeState::Deactivating {
            deactivation_epoch: current_epoch + 1,
        };
    }
}
