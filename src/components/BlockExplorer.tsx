import React, { useState } from 'react';
import { Block, Transaction } from '../types.ts';
import { Box, CheckCircle2, ChevronRight, Hash, Search, Clock, ShieldCheck, Flame } from 'lucide-react';

interface BlockExplorerProps {
  blocks: Block[];
  onSelectBlock?: (block: Block) => void;
}

export const BlockExplorer: React.FC<BlockExplorerProps> = ({ blocks }) => {
  const [selectedBlock, setSelectedBlock] = useState<Block | null>(blocks[0] || null);
  const [searchTerm, setSearchTerm] = useState('');

  const filteredBlocks = blocks.filter((b) => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    return (
      b.hash.toLowerCase().includes(term) ||
      b.header.slot.toString() === term ||
      b.header.leader.toLowerCase().includes(term)
    );
  });

  return (
    <div className="space-y-6">
      {/* Search Header */}
      <div className="bg-[#0F1117] border border-[#1F2937] rounded-lg p-5 flex flex-col md:flex-row items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Box className="w-5 h-5 text-[#7C3AED]" /> Aurora Canonical Ledger Explorer
          </h2>
          <p className="text-xs text-[#9CA3AF] mt-1">
            Real-time feed of sealed blocks with cryptographic state roots, Merkle transaction commitments, and BFT commit votes.
          </p>
        </div>

        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search by Slot, Hash, or Leader..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-[#0A0B0E] border border-[#1F2937] text-xs text-[#E5E7EB] pl-9 pr-3 py-2 rounded-md font-mono focus:outline-none focus:border-[#7C3AED]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Blocks List */}
        <div className="lg:col-span-5 space-y-2.5 max-h-[650px] overflow-y-auto pr-1">
          {filteredBlocks.map((block) => {
            const isSelected = selectedBlock?.hash === block.hash;
            return (
              <div
                key={block.hash}
                onClick={() => setSelectedBlock(block)}
                className={`p-4 rounded-lg border cursor-pointer transition-all ${
                  isSelected
                    ? 'bg-[#0F1117] border-[#7C3AED] shadow-[0_0_15px_rgba(124,58,237,0.25)]'
                    : 'bg-[#0F1117] border-[#1F2937] hover:border-[#374151]'
                }`}
              >
                <div className="flex items-center justify-between font-mono text-xs">
                  <span className="font-bold text-white flex items-center gap-1.5">
                    <Box className="w-3.5 h-3.5 text-[#06B6D4]" /> Slot #{block.header.slot}
                  </span>
                  <span
                    className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded ${
                      block.status === 'finalized'
                        ? 'bg-[#10B98122] text-[#10B981] border border-[#10B98144]'
                        : 'bg-[#F59E0B22] text-[#F59E0B] border border-[#F59E0B44]'
                    }`}
                  >
                    {block.status}
                  </span>
                </div>

                <div className="mt-2 text-[11px] font-mono text-[#9CA3AF] truncate">
                  <span className="text-[#6B7280]">Hash:</span> {block.hash}
                </div>

                <div className="mt-2.5 flex items-center justify-between text-[11px] text-[#9CA3AF] font-mono">
                  <span>Txs: <strong className="text-white">{block.transactions.length}</strong></span>
                  <span>Votes: <strong className="text-[#10B981]">{block.votes.length}</strong></span>
                  <span className="text-[#6B7280]">
                    {new Date(block.header.timestamp).toLocaleTimeString()}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Selected Block Deep Inspector */}
        <div className="lg:col-span-7">
          {selectedBlock ? (
            <div className="bg-[#0F1117] border border-[#1F2937] rounded-lg p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1F2937] pb-3">
                <div>
                  <h3 className="text-sm font-bold text-white font-mono flex items-center gap-2">
                    <Hash className="w-4 h-4 text-[#7C3AED]" /> Block Header #{selectedBlock.header.slot}
                  </h3>
                  <span className="text-xs text-[#9CA3AF] font-mono">
                    Epoch {selectedBlock.header.epoch} • Chain ID: {selectedBlock.header.chainId}
                  </span>
                </div>
                <span className="text-xs font-mono bg-[#10B98122] text-[#10B981] border border-[#10B98144] px-2.5 py-1 rounded-full flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Canonical State Sealed
                </span>
              </div>

              {/* Hashes & Roots Grid */}
              <div className="space-y-2 text-xs font-mono">
                <div className="bg-[#0A0B0E] p-3 rounded-md border border-[#1F2937]">
                  <div className="text-[10px] text-[#6B7280] font-semibold uppercase">Block Hash</div>
                  <div className="text-white break-all">{selectedBlock.hash}</div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  <div className="bg-[#0A0B0E] p-3 rounded-md border border-[#1F2937]">
                    <div className="text-[10px] text-[#7C3AED] font-semibold uppercase">State Root (Authenticated)</div>
                    <div className="text-[#E5E7EB] truncate">{selectedBlock.header.stateRoot}</div>
                  </div>
                  <div className="bg-[#0A0B0E] p-3 rounded-md border border-[#1F2937]">
                    <div className="text-[10px] text-[#06B6D4] font-semibold uppercase">Transaction Root</div>
                    <div className="text-[#E5E7EB] truncate">{selectedBlock.header.transactionRoot}</div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  <div className="bg-[#0A0B0E] p-3 rounded-md border border-[#1F2937]">
                    <div className="text-[10px] text-[#F59E0B] font-semibold uppercase">Leader Proposer</div>
                    <div className="text-[#E5E7EB] truncate">{selectedBlock.header.leader}</div>
                  </div>
                  <div className="bg-[#0A0B0E] p-3 rounded-md border border-[#1F2937]">
                    <div className="text-[10px] text-[#10B981] font-semibold uppercase">Clock Sequence</div>
                    <div className="text-[#E5E7EB]">{selectedBlock.header.clockSequence.toLocaleString()} ticks</div>
                  </div>
                </div>
              </div>

              {/* Transactions in Block */}
              <div>
                <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-2">
                  Included Transactions ({selectedBlock.transactions.length})
                </h4>
                {selectedBlock.transactions.length === 0 ? (
                  <div className="bg-[#0A0B0E] p-4 rounded-md text-center text-xs text-[#6B7280] font-mono border border-[#1F2937]">
                    No user transactions packed in this slot (Empty Tick Block)
                  </div>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {selectedBlock.transactions.map((tx) => (
                      <div
                        key={tx.hash}
                        className="bg-[#0A0B0E] p-3 rounded-md border border-[#1F2937] text-xs font-mono space-y-1"
                      >
                        <div className="flex justify-between text-[#06B6D4]">
                          <span>TX: {tx.hash.slice(0, 16)}...</span>
                          <span className="text-[#9CA3AF]">Payer: {tx.feePayer.slice(0, 10)}...</span>
                        </div>
                        <div className="text-[#9CA3AF] text-[11px]">
                          Base Fee: {tx.baseFee} Sparks | Priority: {tx.priorityFee} Sparks
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="bg-[#0F1117] border border-[#1F2937] rounded-lg p-12 text-center text-xs text-[#6B7280]">
              Select a block to inspect its cryptographic header and transaction Merkle roots.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
