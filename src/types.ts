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

export interface ValidatorNode {
  id: string;
  moniker: string;
  address: string;
  pubkey: string;
  activeStake: string | bigint;
  activeStakeAura: number;
  commissionRate: number;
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
  accessList: {
    readAccounts: string[];
    writeAccounts: string[];
  };
  instructions: {
    programId: string;
    accounts: string[];
    type: string;
    params: Record<string, any>;
  }[];
  signature: string;
  timestamp: number;
  status: 'pending' | 'executed' | 'finalized' | 'failed';
}

export interface Block {
  hash: string;
  header: BlockHeader;
  transactions: Transaction[];
  receipts: TransactionReceipt[];
  votes: { validator: string; slot: number; type: string; signature: string }[];
  status: 'proposed' | 'voted' | 'justified' | 'finalized';
  finalityTimeMs?: number;
}

export interface ExecutionDAGNode {
  txHash: string;
  batchIndex: number;
  readSet: string[];
  writeSet: string[];
  dependencies: string[];
  durationMs: number;
}
