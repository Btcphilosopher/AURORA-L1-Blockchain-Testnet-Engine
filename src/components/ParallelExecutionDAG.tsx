import React, { useState } from 'react';
import { ExecutionDAGNode, TransactionReceipt } from '../types.ts';
import { GitCommit, Layers, Cpu, CheckCircle, ArrowRight, Play } from 'lucide-react';

interface ParallelDAGProps {
  dagNodes: ExecutionDAGNode[];
  onTriggerBurst: (count: number) => void;
}

export const ParallelExecutionDAG: React.FC<ParallelDAGProps> = ({
  dagNodes,
  onTriggerBurst,
}) => {
  const [burstCount, setBurstCount] = useState<number>(20);

  // Group nodes by batch index
  const batches: Record<number, ExecutionDAGNode[]> = {};
  for (const node of dagNodes) {
    if (!batches[node.batchIndex]) {
      batches[node.batchIndex] = [];
    }
    batches[node.batchIndex].push(node);
  }

  const batchKeys = Object.keys(batches).map(Number).sort((a, b) => a - b);

  return (
    <div className="space-y-6">
      {/* Header & Burst Trigger */}
      <div className="bg-[#0F1117] border border-[#1F2937] rounded-lg p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Cpu className="w-5 h-5 text-[#7C3AED]" /> Parallel Execution DAG Scheduler
          </h2>
          <p className="text-xs text-[#9CA3AF] mt-1 max-w-2xl">
            Transactions declare explicit Read/Write account access lists. Non-conflicting transactions execute concurrently across parallel worker threads, while conflicting accounts are grouped into sequential topological batches.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <select
            value={burstCount}
            onChange={(e) => setBurstCount(Number(e.target.value))}
            className="bg-[#111827] border border-[#1F2937] text-[#E5E7EB] text-xs rounded-md px-3 py-2 font-mono focus:outline-none focus:border-[#7C3AED]"
          >
            <option value="10">10 Tx Batch</option>
            <option value="25">25 Tx Burst</option>
            <option value="50">50 Tx Stress</option>
          </select>
          <button
            onClick={() => onTriggerBurst(burstCount)}
            className="bg-gradient-to-r from-[#7C3AED] to-[#06B6D4] hover:from-[#6D28D9] hover:to-[#0891B2] text-white text-xs font-bold px-4 py-2 rounded-md flex items-center gap-2 shadow-[0_0_15px_rgba(124,58,237,0.3)] transition"
          >
            <Play className="w-3.5 h-3.5" /> Inject Parallel Tx Burst
          </button>
        </div>
      </div>

      {/* DAG Visualization Pipeline */}
      {dagNodes.length === 0 ? (
        <div className="bg-[#0F1117] border border-[#1F2937] border-dashed rounded-lg p-12 text-center">
          <Layers className="w-8 h-8 text-[#4B5563] mx-auto mb-3" />
          <h3 className="text-sm font-semibold text-[#E5E7EB]">No Transactions in Current Slot Batch</h3>
          <p className="text-xs text-[#6B7280] mt-1">
            Click "Inject Parallel Tx Burst" above or submit a transfer in the Wallet tab to inspect real-time parallel execution.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-[#9CA3AF] px-1 font-mono">
            <span>
              Total Transactions Scheduled: <strong className="text-white">{dagNodes.length}</strong>
            </span>
            <span>
              Parallel Stages: <strong className="text-[#06B6D4]">{batchKeys.length} Concurrent Batches</strong>
            </span>
          </div>

          <div className="space-y-4">
            {batchKeys.map((bIdx) => {
              const nodesInBatch = batches[bIdx];
              return (
                <div
                  key={bIdx}
                  className="bg-[#0F1117] border border-[#1F2937] rounded-lg p-5 relative overflow-hidden"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5 border-b border-[#1F2937] pb-3">
                    <div className="flex items-center gap-2">
                      <span className="bg-[#7C3AED22] text-[#7C3AED] border border-[#7C3AED44] text-[10px] font-mono px-2.5 py-0.5 rounded font-bold">
                        STAGE {bIdx}: CONCURRENT WORKER BATCH
                      </span>
                      <span className="text-xs text-[#9CA3AF] font-mono">
                        ({nodesInBatch.length} independent txs executing simultaneously)
                      </span>
                    </div>
                    <span className="text-[11px] font-mono text-[#10B981] flex items-center gap-1.5">
                      <CheckCircle className="w-3.5 h-3.5" /> Zero Conflict State Transition
                    </span>
                  </div>

                  {/* Worker Threads Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {nodesInBatch.map((node) => (
                      <div
                        key={node.txHash}
                        className="bg-[#0A0B0E] border border-[#1F2937] rounded-md p-3 text-xs space-y-2 hover:border-[#374151] transition"
                      >
                        <div className="flex items-center justify-between font-mono">
                          <span className="text-[#06B6D4] font-bold">
                            TX: {node.txHash.slice(0, 10)}...
                          </span>
                          <span className="text-[10px] text-[#9CA3AF] bg-[#111827] px-2 py-0.5 rounded border border-[#1F2937]">
                            ⏱️ {node.durationMs}ms
                          </span>
                        </div>

                        {/* Access Lists */}
                        <div className="space-y-1 font-mono text-[11px]">
                          <div className="text-[#9CA3AF] truncate">
                            <span className="text-[#F59E0B] font-bold">WRITE:</span>{' '}
                            {node.writeSet.map((w) => w.slice(0, 10) + '...').join(', ')}
                          </div>
                          {node.readSet.length > 0 && (
                            <div className="text-[#9CA3AF] truncate">
                              <span className="text-[#38BDF8] font-bold">READ:</span>{' '}
                              {node.readSet.map((r) => r.slice(0, 10) + '...').join(', ')}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
