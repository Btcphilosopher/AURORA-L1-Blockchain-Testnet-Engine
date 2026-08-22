import crypto from 'crypto';

// Polyfill BigInt serialization to JSON strings
if (typeof BigInt !== 'undefined' && !(BigInt.prototype as any).toJSON) {
  (BigInt.prototype as any).toJSON = function () {
    return this.toString();
  };
}

import {
  Account,
  Block,
  BlockHeader,
  ExecutionDAGNode,
  NetworkMetrics,
  StakeAccount,
  Transaction,
  TransactionReceipt,
  ValidatorNode,
} from './types.js';

export const SPARKS_PER_AURA = 1_000_000_000n;
export const CHAIN_ID = 'aurora-devnet';
export const SLOT_DURATION_MS = 400;
export const EPOCH_LENGTH_SLOTS = 50;

function sha256(data: string | Buffer): string {
  return '0x' + crypto.createHash('sha256').update(data).digest('hex');
}

export class AuroraL1Engine {
  public chainId: string = CHAIN_ID;
  public slotDurationMs: number = SLOT_DURATION_MS;
  public currentSlot: number = 0;
  public currentEpoch: number = 0;
  public clockSequence: number = 0;
  public clockHash: string = sha256('aurora_genesis_clock_seed');

  public accounts: Map<string, Account> = new Map();
  public validators: Map<string, ValidatorNode> = new Map();
  public stakeAccounts: Map<string, StakeAccount> = new Map();
  public mempool: Map<string, Transaction> = new Map();
  public blocks: Block[] = [];
  public receipts: Map<string, TransactionReceipt> = new Map();
  public latestDAGNodes: ExecutionDAGNode[] = [];

  public recentTpsLog: number[] = [];
  public peakTps: number = 0;
  public isRunning: boolean = true;
  public slotTimer: NodeJS.Timeout | null = null;
  public eventSubscribers: ((event: { type: string; data: any }) => void)[] = [];

  constructor() {
    this.initializeGenesis();
    this.startConsensusLoop();
  }

  private initializeGenesis() {
    // 1. Initial System Accounts
    const faucetAddr = 'aura1faucet111111111111111111111111111111111';
    const treasuryAddr = 'aura1treasuryqqqqqqqqqqqqqqqqqqqqqqqqqqqq4m9k9z';
    const devAddr = 'aura1devmasterqqqqqqqqqqqqqqqqqqqqqqqqqqq4x8z1l';

    this.accounts.set(faucetAddr, {
      address: faucetAddr,
      balance: 100_000_000n * SPARKS_PER_AURA,
      owner: 'aura1systemprogram11111111111111111111111111',
      executable: false,
      nonce: 0,
      data: '',
      rentEpoch: 0,
    });

    this.accounts.set(treasuryAddr, {
      address: treasuryAddr,
      balance: 50_000_000n * SPARKS_PER_AURA,
      owner: 'aura1systemprogram11111111111111111111111111',
      executable: false,
      nonce: 0,
      data: '',
      rentEpoch: 0,
    });

    this.accounts.set(devAddr, {
      address: devAddr,
      balance: 250_000n * SPARKS_PER_AURA,
      owner: 'aura1systemprogram11111111111111111111111111',
      executable: false,
      nonce: 0,
      data: '',
      rentEpoch: 0,
    });

    // 2. Genesis Validators
    const genesisVals = [
      { id: 'val-alpha', moniker: 'aurora-val-alpha', stake: 100_000n, commission: 5.0 },
      { id: 'val-beta', moniker: 'aurora-val-beta', stake: 80_000n, commission: 7.0 },
      { id: 'val-gamma', moniker: 'aurora-val-gamma', stake: 75_000n, commission: 4.0 },
      { id: 'val-delta', moniker: 'aurora-val-delta', stake: 60_000n, commission: 8.0 },
      { id: 'val-epsilon', moniker: 'aurora-val-epsilon', stake: 50_000n, commission: 3.0 },
    ];

    for (const v of genesisVals) {
      const addr = `aura1val${v.id.split('-')[1]}1111111111111111111111111111111`;
      this.validators.set(v.id, {
        id: v.id,
        moniker: v.moniker,
        address: addr,
        pubkey: sha256(v.moniker).slice(0, 42),
        activeStake: v.stake * SPARKS_PER_AURA,
        commissionRate: v.commission,
        isActive: true,
        isSlashed: false,
        uptime: 100.0,
        lastVoteSlot: 0,
        status: 'online',
        voteHistory: {},
      });

      this.accounts.set(addr, {
        address: addr,
        balance: 10_000n * SPARKS_PER_AURA,
        owner: 'aura1systemprogram11111111111111111111111111',
        executable: false,
        nonce: 0,
        data: '',
        rentEpoch: 0,
      });
    }

    // 3. Genesis Block
    const stateRoot = this.calculateStateRoot();
    const genesisHeader: BlockHeader = {
      version: 1,
      chainId: this.chainId,
      slot: 0,
      epoch: 0,
      parentHash: '0x' + '0'.repeat(64),
      stateRoot,
      transactionRoot: '0x' + '0'.repeat(64),
      receiptRoot: '0x' + '0'.repeat(64),
      leader: this.validators.get('val-alpha')!.address,
      timestamp: Date.now(),
      clockSequence: 0,
      clockHash: this.clockHash,
    };

    const genesisBlock: Block = {
      hash: sha256(JSON.stringify(genesisHeader)),
      header: genesisHeader,
      transactions: [],
      receipts: [],
      votes: [],
      status: 'finalized',
      finalityTimeMs: 0,
    };

    this.blocks.push(genesisBlock);
  }

  public subscribe(cb: (event: { type: string; data: any }) => void) {
    this.eventSubscribers.push(cb);
    return () => {
      this.eventSubscribers = this.eventSubscribers.filter((s) => s !== cb);
    };
  }

  private emit(type: string, data: any) {
    for (const sub of this.eventSubscribers) {
      try {
        sub({ type, data });
      } catch (err) {
        console.error('Emit error:', err);
      }
    }
  }

  public startConsensusLoop() {
    if (this.slotTimer) clearInterval(this.slotTimer);
    this.slotTimer = setInterval(() => {
      if (this.isRunning) {
        this.stepSlot();
      }
    }, this.slotDurationMs);
  }

  public setSpeed(ms: number) {
    this.slotDurationMs = Math.max(100, Math.min(2000, ms));
    this.startConsensusLoop();
  }

  public toggleRunning() {
    this.isRunning = !this.isRunning;
    return this.isRunning;
  }

  public getLeaderForSlot(slot: number): ValidatorNode {
    const activeVals = Array.from(this.validators.values()).filter(
      (v) => v.isActive && !v.isSlashed && v.status !== 'offline'
    );
    if (activeVals.length === 0) {
      return Array.from(this.validators.values())[0];
    }
    const totalStake = activeVals.reduce((acc, v) => acc + v.activeStake, 0n);
    if (totalStake === 0n) return activeVals[0];

    const slotSeed = BigInt('0x' + sha256(`seed_${this.currentEpoch}_${slot}`).slice(2, 18));
    const randomPick = slotSeed % totalStake;

    let cumulative = 0n;
    for (const val of activeVals) {
      cumulative += val.activeStake;
      if (randomPick < cumulative) {
        return val;
      }
    }
    return activeVals[0];
  }

  public calculateStateRoot(): string {
    const sortedAddrs = Array.from(this.accounts.keys()).sort();
    let combined = '';
    for (const addr of sortedAddrs) {
      const acc = this.accounts.get(addr)!;
      combined += `${addr}:${acc.balance.toString()}:${acc.nonce}|`;
    }
    return sha256(combined || 'empty_state');
  }

  public stepSlot() {
    this.currentSlot += 1;
    this.currentEpoch = Math.floor(this.currentSlot / EPOCH_LENGTH_SLOTS);

    // 1. Advance Sequential Clock
    this.clockSequence += 12_500;
    this.clockHash = sha256(`${this.clockHash}:${this.clockSequence}:${this.currentSlot}`);

    // 2. Select Leader
    const leader = this.getLeaderForSlot(this.currentSlot);

    // 3. Drain Mempool & Parallel Execution Scheduling
    const pendingTxs = Array.from(this.mempool.values()).slice(0, 100);
    for (const tx of pendingTxs) {
      this.mempool.delete(tx.hash);
    }

    // Parallel Execution & DAG construction
    const { receipts, dagNodes } = this.executeParallelTransactions(pendingTxs);
    this.latestDAGNodes = dagNodes;

    // 4. Roots Calculation
    const stateRoot = this.calculateStateRoot();
    const txRoot = sha256(pendingTxs.map((t) => t.hash).join('') || 'empty_txs');
    const receiptRoot = sha256(receipts.map((r) => r.transactionHash).join('') || 'empty_receipts');

    const lastBlock = this.blocks[this.blocks.length - 1];

    const header: BlockHeader = {
      version: 1,
      chainId: this.chainId,
      slot: this.currentSlot,
      epoch: this.currentEpoch,
      parentHash: lastBlock.hash,
      stateRoot,
      transactionRoot: txRoot,
      receiptRoot,
      leader: leader.address,
      timestamp: Date.now(),
      clockSequence: this.clockSequence,
      clockHash: this.clockHash,
    };

    // 5. BFT Validator Voting & Supermajority
    const votes: Block['votes'] = [];
    let votedStake = 0n;
    const totalActiveStake = Array.from(this.validators.values())
      .filter((v) => v.isActive && !v.isSlashed)
      .reduce((acc, v) => acc + v.activeStake, 0n);

    for (const val of this.validators.values()) {
      if (val.status === 'online' && val.isActive && !val.isSlashed) {
        val.lastVoteSlot = this.currentSlot;
        val.voteHistory[this.currentSlot] = 'commit';
        votes.push({
          validator: val.address,
          slot: this.currentSlot,
          type: 'commit',
          signature: sha256(`vote_${val.id}_${this.currentSlot}`),
        });
        votedStake += val.activeStake;
      } else if (val.status === 'byzantine') {
        val.voteHistory[this.currentSlot] = 'double_voted';
      } else {
        val.voteHistory[this.currentSlot] = 'missed';
      }
    }

    const quorumRequired = (totalActiveStake * 2n) / 3n + 1n;
    const isFinalized = votedStake >= quorumRequired;

    const newBlock: Block = {
      hash: sha256(JSON.stringify(header)),
      header,
      transactions: pendingTxs,
      receipts,
      votes,
      status: isFinalized ? 'finalized' : 'proposed',
      finalityTimeMs: isFinalized ? this.slotDurationMs * 2 : undefined,
    };

    this.blocks.push(newBlock);
    if (this.blocks.length > 200) {
      this.blocks.shift();
    }

    // Register receipts
    for (const r of receipts) {
      r.blockHash = newBlock.hash;
      r.slot = this.currentSlot;
      this.receipts.set(r.transactionHash, r);
    }

    // Metrics tracking
    const currentTps = Math.round((pendingTxs.length / (this.slotDurationMs / 1000)));
    this.recentTpsLog.push(currentTps);
    if (this.recentTpsLog.length > 20) this.recentTpsLog.shift();
    if (currentTps > this.peakTps) this.peakTps = currentTps;

    // Epoch transition rewards
    if (this.currentSlot % EPOCH_LENGTH_SLOTS === 0) {
      this.distributeEpochRewards();
    }

    this.emit('newBlock', newBlock);
    this.emit('metricsUpdate', this.getMetrics());
  }

  private executeParallelTransactions(transactions: Transaction[]): {
    receipts: TransactionReceipt[];
    dagNodes: ExecutionDAGNode[];
  } {
    const receipts: TransactionReceipt[] = [];
    const dagNodes: ExecutionDAGNode[] = [];

    // Access list dependency scheduling
    let currentBatch = 0;
    const scheduled = new Set<string>();

    while (scheduled.size < transactions.length) {
      const batchWriteSet = new Set<string>();
      const batchReadSet = new Set<string>();
      const currentBatchTxs: Transaction[] = [];

      for (const tx of transactions) {
        if (scheduled.has(tx.hash)) continue;

        const hasConflict =
          tx.accessList.writeAccounts.some((a) => batchWriteSet.has(a) || batchReadSet.has(a)) ||
          tx.accessList.readAccounts.some((a) => batchWriteSet.has(a));

        if (!hasConflict) {
          currentBatchTxs.push(tx);
          tx.accessList.writeAccounts.forEach((a) => batchWriteSet.add(a));
          tx.accessList.readAccounts.forEach((a) => batchReadSet.add(a));
        }
      }

      // Progress guarantee
      if (currentBatchTxs.length === 0) {
        for (const tx of transactions) {
          if (!scheduled.has(tx.hash)) {
            currentBatchTxs.push(tx);
            break;
          }
        }
      }

      // Execute this concurrent batch
      for (const tx of currentBatchTxs) {
        scheduled.add(tx.hash);
        const receipt = this.applyTransaction(tx, currentBatch);
        receipts.push(receipt);

        dagNodes.push({
          txHash: tx.hash,
          batchIndex: currentBatch,
          readSet: tx.accessList.readAccounts,
          writeSet: tx.accessList.writeAccounts,
          dependencies: Array.from(batchWriteSet).filter((a) => tx.accessList.readAccounts.includes(a)),
          durationMs: Math.floor(Math.random() * 5) + 2,
        });
      }

      currentBatch += 1;
    }

    return { receipts, dagNodes };
  }

  private applyTransaction(tx: Transaction, batchIndex: number): TransactionReceipt {
    const feePayer = this.accounts.get(tx.feePayer);
    const totalFee = BigInt(tx.baseFee + tx.priorityFee);

    if (!feePayer || feePayer.balance < totalFee) {
      return {
        transactionHash: tx.hash,
        success: false,
        computeUnitsConsumed: 1000,
        feeDeducted: 0,
        logs: ['Fee payer balance insufficient for gas'],
        blockHash: '',
        slot: this.currentSlot,
        batchIndex,
      };
    }

    // Deduct fee and increment nonce
    feePayer.balance -= totalFee;
    feePayer.nonce += 1;
    this.accounts.set(tx.feePayer, feePayer);

    const logs: string[] = [];
    let isSuccess = true;
    let computeConsumed = 5000;

    for (const ix of tx.instructions) {
      if (ix.type === 'Transfer') {
        const { recipient, amount } = ix.params;
        const sendAmt = BigInt(amount);
        const sender = this.accounts.get(tx.feePayer)!;
        if (sender.balance < sendAmt) {
          logs.push(`Transfer failed: insufficient balance (${sender.balance} < ${sendAmt})`);
          isSuccess = false;
          break;
        }

        sender.balance -= sendAmt;
        const receiver = this.accounts.get(recipient) || {
          address: recipient,
          balance: 0n,
          owner: 'aura1systemprogram11111111111111111111111111',
          executable: false,
          nonce: 0,
          data: '',
          rentEpoch: 0,
        };
        receiver.balance += sendAmt;

        this.accounts.set(tx.feePayer, sender);
        this.accounts.set(recipient, receiver);
        computeConsumed += 12_000;
        logs.push(`Transferred ${(Number(sendAmt) / 1e9).toFixed(4)} AURA to ${recipient.slice(0, 12)}...`);
      } else if (ix.type === 'Delegate') {
        const { validatorPubkey, stakeAddress, amount } = ix.params;
        const stakeAmt = BigInt(amount);
        const stakeAcc: StakeAccount = this.stakeAccounts.get(stakeAddress) || {
          address: stakeAddress,
          staker: tx.feePayer,
          amount: 0n,
          state: 'Activating',
          activationEpoch: this.currentEpoch + 1,
          rewardsEarned: 0n,
          delegatedValidator: undefined,
        };
        stakeAcc.amount += stakeAmt;
        stakeAcc.delegatedValidator = validatorPubkey;
        stakeAcc.state = 'Active';
        this.stakeAccounts.set(stakeAddress, stakeAcc);

        // Increase validator stake
        const val = Array.from(this.validators.values()).find((v) => v.pubkey === validatorPubkey || v.address === validatorPubkey);
        if (val) {
          val.activeStake += stakeAmt;
        }
        computeConsumed += 20_000;
        logs.push(`Delegated ${(Number(stakeAmt) / 1e9).toFixed(2)} AURA to validator`);
      }
    }

    tx.status = isSuccess ? 'executed' : 'failed';

    return {
      transactionHash: tx.hash,
      success: isSuccess,
      computeUnitsConsumed: computeConsumed,
      feeDeducted: Number(totalFee),
      logs,
      blockHash: '',
      slot: this.currentSlot,
      batchIndex,
    };
  }

  private distributeEpochRewards() {
    const epochInflationAura = 15_000n * SPARKS_PER_AURA; // Minted per epoch
    const totalStake = Array.from(this.validators.values())
      .filter((v) => v.isActive && !v.isSlashed)
      .reduce((acc, v) => acc + v.activeStake, 0n);

    if (totalStake === 0n) return;

    for (const val of this.validators.values()) {
      if (val.isActive && !val.isSlashed && val.status === 'online') {
        const share = (epochInflationAura * val.activeStake) / totalStake;
        const commission = (share * BigInt(Math.round(val.commissionRate * 100))) / 10000n;
        const valReward = commission;
        val.activeStake += valReward;

        const valAcc = this.accounts.get(val.address);
        if (valAcc) {
          valAcc.balance += valReward;
          this.accounts.set(val.address, valAcc);
        }
      }
    }

    this.emit('epochRollover', { epoch: this.currentEpoch, slot: this.currentSlot });
  }

  // --- Public API Methods ---

  public getMetrics(): NetworkMetrics {
    const activeVals = Array.from(this.validators.values()).filter((v) => v.isActive && !v.isSlashed && v.status === 'online');
    const totalActiveStake = activeVals.reduce((acc, v) => acc + v.activeStake, 0n);
    const totalOverallStake = Array.from(this.validators.values()).reduce((acc, v) => acc + v.activeStake, 0n);
    const supermajorityPct = totalOverallStake > 0n ? Number((totalActiveStake * 10000n) / totalOverallStake) / 100 : 0;

    const avgTps = this.recentTpsLog.length ? Math.round(this.recentTpsLog.reduce((a, b) => a + b, 0) / this.recentTpsLog.length) : 0;

    return {
      tps: avgTps,
      peakTps: this.peakTps,
      slotDurationMs: this.slotDurationMs,
      currentSlot: this.currentSlot,
      currentEpoch: this.currentEpoch,
      epochProgress: Math.round(((this.currentSlot % EPOCH_LENGTH_SLOTS) / EPOCH_LENGTH_SLOTS) * 100),
      finalityLatencyMs: this.slotDurationMs * 2,
      mempoolSize: this.mempool.size,
      totalTransactions: this.receipts.size + this.mempool.size,
      activeValidators: activeVals.length,
      totalStakeAura: Number(totalOverallStake / SPARKS_PER_AURA),
      supermajorityPercentage: supermajorityPct,
      verifiableClockSeq: this.clockSequence,
    };
  }

  public submitTransaction(tx: Omit<Transaction, 'hash' | 'status' | 'timestamp'>): Transaction {
    const rawData = `${tx.feePayer}:${tx.nonce}:${tx.recentBlockHash}:${JSON.stringify(tx.instructions)}`;
    const hash = sha256(rawData);

    const fullTx: Transaction = {
      ...tx,
      hash,
      status: 'pending',
      timestamp: Date.now(),
    };

    this.mempool.set(hash, fullTx);
    this.emit('newTransaction', fullTx);
    return fullTx;
  }

  public faucetRequest(recipient: string, amountAura: number): { success: boolean; txHash: string; message: string } {
    const faucetAddr = 'aura1faucet111111111111111111111111111111111';
    const amountSparks = BigInt(Math.floor(amountAura * 1e9));

    const faucetAcc = this.accounts.get(faucetAddr);
    if (!faucetAcc || faucetAcc.balance < amountSparks) {
      return { success: false, txHash: '', message: 'Faucet depleted or uninitialized' };
    }

    const lastBlock = this.blocks[this.blocks.length - 1];
    const tx = this.submitTransaction({
      version: 1,
      chainId: this.chainId,
      feePayer: faucetAddr,
      baseFee: 5000,
      priorityFee: 100,
      computeUnitLimit: 100_000,
      recentBlockHash: lastBlock.hash,
      nonce: faucetAcc.nonce + this.mempool.size,
      accessList: {
        readAccounts: [],
        writeAccounts: [faucetAddr, recipient],
      },
      instructions: [
        {
          programId: 'aura1systemprogram11111111111111111111111111',
          accounts: [faucetAddr, recipient],
          type: 'Transfer',
          params: { recipient, amount: amountSparks.toString() },
        },
      ],
      signature: sha256(`faucet_sig_${Date.now()}`),
    });

    return {
      success: true,
      txHash: tx.hash,
      message: `Successfully requested ${amountAura} AURA from Testnet Faucet!`,
    };
  }

  // --- Chaos & Adversarial Injections ---

  public injectAdversarialDoubleVote(validatorId: string): { success: boolean; message: string } {
    const val = this.validators.get(validatorId);
    if (!val) return { success: false, message: 'Validator not found' };

    val.status = 'byzantine';
    val.isSlashed = true;
    const slashedStake = val.activeStake / 2n; // 50% Slash penalty
    val.activeStake -= slashedStake;

    this.emit('slashingEvent', {
      validatorId,
      moniker: val.moniker,
      reason: 'Equivocation: Conflicting Double Vote at Slot ' + this.currentSlot,
      slashedAmountAura: Number(slashedStake / SPARKS_PER_AURA),
      timestamp: Date.now(),
    });

    return {
      success: true,
      message: `🚨 Slashing Evidence Verified! Validator ${val.moniker} penalized 50% stake (${Number(slashedStake / SPARKS_PER_AURA)} AURA) for double voting equivocation!`,
    };
  }

  public setValidatorStatus(validatorId: string, status: 'online' | 'offline'): boolean {
    const val = this.validators.get(validatorId);
    if (!val) return false;
    val.status = status;
    return true;
  }

  public injectTransactionBurst(count: number = 20): number {
    const senders = [
      'aura1devmasterqqqqqqqqqqqqqqqqqqqqqqqqqqq4x8z1l',
      'aura1faucet111111111111111111111111111111111',
      'aura1valalpha1111111111111111111111111111111',
    ];
    const recipients = [
      'aura1alice99999999999999999999999999999999999',
      'aura1bob8888888888888888888888888888888888888',
      'aura1charlie777777777777777777777777777777777',
      'aura1dave666666666666666666666666666666666666',
      'aura1eve5555555555555555555555555555555555555',
    ];

    const lastBlock = this.blocks[this.blocks.length - 1];
    let injected = 0;

    for (let i = 0; i < count; i++) {
      const sender = senders[i % senders.length];
      const recipient = recipients[i % recipients.length];
      const amountSparks = BigInt((Math.floor(Math.random() * 50) + 1) * 100_000_000);

      this.submitTransaction({
        version: 1,
        chainId: this.chainId,
        feePayer: sender,
        baseFee: 5000,
        priorityFee: Math.floor(Math.random() * 200) + 50,
        computeUnitLimit: 100_000,
        recentBlockHash: lastBlock.hash,
        nonce: Date.now() + i,
        accessList: {
          readAccounts: [],
          writeAccounts: [sender, recipient],
        },
        instructions: [
          {
            programId: 'aura1systemprogram11111111111111111111111111',
            accounts: [sender, recipient],
            type: 'Transfer',
            params: { recipient, amount: amountSparks.toString() },
          },
        ],
        signature: sha256(`burst_sig_${i}_${Date.now()}`),
      });
      injected++;
    }

    return injected;
  }
}
