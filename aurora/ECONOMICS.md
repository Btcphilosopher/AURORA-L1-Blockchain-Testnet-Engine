# AURORA Tokenomics & Economic Model

## 1. Native Currency: AURA

- **Unit**: AURA
- **Base Sub-Unit**: Spark ($10^{-9}$ AURA, 9 decimal places)
- **$1 \text{ AURA} = 1,000,000,000 \text{ Sparks}$**
- **Initial Total Supply**: 500,000,000 AURA

---

## 2. Deterministic Fee Model

Transaction fees prevent spam, prioritize compute bandwidth, and incentivize validator participation:

$$\text{Total Fee} = \text{BaseFee} + (\text{ComputeUnitsUsed} \times \text{ComputeUnitPrice}) + \text{PriorityFee}$$

- **Base Fee**: $5,000 \text{ Sparks}$ ($0.000005 \text{ AURA}$)
- **Compute Unit Price**: $1 \text{ Spark}$ per Compute Unit
- **Fee Split**:
  - **50% Burned**: Deflationary sink offsetting token inflation.
  - **40% Validator Reward Pool**: Distributed to active validators and delegators.
  - **10% On-Chain Treasury**: Reserved for protocol development and security bounties.

---

## 3. Disinflationary Staking Rewards

Annual inflation starts at $7.5\%$ and decays linearly by $15\%$ annually until reaching a long-term terminal floor of $1.5\%$:

$$I(t) = \max\left(1.5\%, \; 7.5\% \times (1 - 0.15)^t\right)$$

At each epoch transition:
1. Newly minted inflation tokens are calculated.
2. Rewards are distributed proportionally based on **Active Stake** and **Voting Participation Rate**.
3. **Validator Commission**: Validators charge a commission rate ($c \in [0\%, 100\%]$) on delegator yields. Commission changes must be declared 1 epoch in advance.
