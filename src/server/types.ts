export interface Account {
  address: string;
  balance: bigint; // Sparks (9 decimals: 1 AURA = 1_000_000_000 Sparks)
  owner: string;
  executable: boolean;
  nonce: number;
  data: string;
  rentEpoch: number;
}

export interface AccessList {
  readAccounts: string[];
  writeAccounts: string[];
}

export interface Instruction {
  programId: string;
  accounts: string[];
  type: 'Transfer' | 'CreateAccount' | 'Stake' | 'Delegate' | 'Undelegate' | 'Withdraw';
  params: Record<string, any>;
}

export interface Transaction {
  hash: string;
  version: number;
  chainId: string;
  feePayer: string;
  baseFee: number;
  priorityFee: number;
  computeUnitLimit: number;
  recentBlockHash: string;
  nonce: number;
  accessList: AccessList;
  instructions: Instruction[];
  signature: string;
  timestamp: number;
  status: 'pending' | 'executed' | 'finalized' | 'failed';
}

export interface TransactionReceipt {
  transactionHash: string;
  success: boolean;
  computeUnitsConsumed: number;
  feeDeducted: number;
  logs: string[];
  blockHash: string;
  slot: number;
  batchIndex: number;
}

export interface ValidatorNode {
  id: string;
  moniker: string;
  address: string;
  pubkey: string;
  activeStake: bigint;
  commissionRate: number; // e.g. 5.0 = 5%
  isActive: boolean;
  isSlashed: boolean;
  uptime: number;
  lastVoteSlot: number;
  status: 'online' | 'offline' | 'byzantine';
  voteHistory: Record<number, 'prevote' | 'commit' | 'double_voted' | 'missed'>;
}

export interface BlockHeader {
  version: number;
  chainId: string;
  slot: number;
  epoch: number;
  parentHash: string;
  stateRoot: string;
  transactionRoot: string;
  receiptRoot: string;
  leader: string;
  timestamp: number;
  clockSequence: number;
  clockHash: string;
}

export interface Block {
  hash: string;
  header: BlockHeader;
  transactions: Transaction[];
  receipts: TransactionReceipt[];
  votes: { validator: string; slot: number; type: 'prevote' | 'commit'; signature: string }[];
  status: 'proposed' | 'voted' | 'justified' | 'finalized';
  finalityTimeMs?: number;
}

export interface StakeAccount {
  address: string;
  staker: string;
  amount: bigint;
  delegatedValidator?: string;
  state: 'Activating' | 'Active' | 'Deactivating' | 'Inactive';
  activationEpoch: number;
  rewardsEarned: bigint;
}

export interface ExecutionDAGNode {
  txHash: string;
  batchIndex: number;
  readSet: string[];
  writeSet: string[];
  dependencies: string[];
  durationMs: number;
}

export interface NetworkMetrics {
  tps: number;
  peakTps: number;
  slotDurationMs: number;
  currentSlot: number;
  currentEpoch: number;
  epochProgress: number;
  finalityLatencyMs: number;
  mempoolSize: number;
  totalTransactions: number;
  activeValidators: number;
  totalStakeAura: number;
  supermajorityPercentage: number;
  verifiableClockSeq: number;
}
