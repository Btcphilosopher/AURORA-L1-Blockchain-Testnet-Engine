import React from 'react';
import { ValidatorNode, Block } from '../types.ts';
import { Crown, Power, AlertTriangle, CheckCircle2, XCircle, ShieldAlert } from 'lucide-react';

interface NetworkMeshProps {
  validators: ValidatorNode[];
  currentSlot: number;
  latestBlock: Block | null;
  onToggleValidator: (id: string) => void;
  onTriggerDoubleVote: (id: string) => void;
}

export const NetworkMesh: React.FC<NetworkMeshProps> = ({
  validators,
  currentSlot,
  latestBlock,
  onToggleValidator,
  onTriggerDoubleVote,
}) => {
  const currentLeader = latestBlock?.header.leader;
  const totalStakeAura = validators.reduce((acc, v) => acc + v.activeStakeAura, 0);

  return (
    <div className="space-y-6">
      {/* Top Banner / Explanation */}
      <div className="bg-[#0F1117] border border-[#1F2937] rounded-lg p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <span className="text-lg">🛡️</span> Multi-Validator PoS Consensus Mesh
          </h2>
          <p className="text-xs text-[#9CA3AF] mt-1 max-w-2xl">
            5 independent validator nodes executing stake-weighted BFT consensus. Leaders are elected deterministically per slot based on epoch seed and stake distribution.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
          <div className="bg-[#111827] px-3.5 py-2 rounded-md border border-[#1F2937]">
            <span className="text-[#6B7280]">Total Stake:</span>{' '}
            <span className="text-[#06B6D4] font-bold">{totalStakeAura.toLocaleString()} AURA</span>
          </div>
          <div className="bg-[#111827] px-3.5 py-2 rounded-md border border-[#1F2937]">
            <span className="text-[#6B7280]">BFT Quorum:</span>{' '}
            <span className="text-[#10B981] font-bold">
              {Math.floor((totalStakeAura * 2) / 3 + 1).toLocaleString()} AURA (66.7%)
            </span>
          </div>
        </div>
      </div>

      {/* Validator Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {validators.map((val) => {
          const isLeader = val.address === currentLeader;
          const isOnline = val.status === 'online';
          const isByzantine = val.status === 'byzantine';
          const stakePercent = ((val.activeStakeAura / (totalStakeAura || 1)) * 100).toFixed(1);

          return (
            <div
              key={val.id}
              className={`relative rounded-lg p-5 border transition-all ${
                isLeader
                  ? 'bg-[#0F1117] border-[#7C3AED] shadow-[0_0_20px_rgba(124,58,237,0.25)]'
                  : isByzantine
                  ? 'bg-[#0F1117] border-[#EF4444] shadow-[0_0_20px_rgba(239,68,68,0.25)]'
                  : isOnline
                  ? 'bg-[#0F1117] border-[#1F2937] hover:border-[#374151]'
                  : 'bg-[#0A0B0E] border-[#1F2937] opacity-60'
              }`}
            >
              {/* Leader Badge */}
              {isLeader && (
                <div className="absolute -top-3 right-4 bg-gradient-to-r from-[#7C3AED] to-[#06B6D4] text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1 shadow-md">
                  <Crown className="w-3 h-3" /> SLOT LEADER
                </div>
              )}

              {/* Header: Moniker & Status */}
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div
                    className={`w-2.5 h-2.5 rounded-full ${
                      isByzantine
                        ? 'bg-[#EF4444] animate-ping'
                        : isOnline
                        ? 'bg-[#10B981]'
                        : 'bg-[#4B5563]'
                    }`}
                  />
                  <h3 className="font-mono font-bold text-sm text-white">{val.moniker}</h3>
                </div>
                <span
                  className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded ${
                    isByzantine
                      ? 'bg-[#EF444422] text-[#EF4444] border border-[#EF444444]'
                      : isOnline
                      ? 'bg-[#10B98122] text-[#10B981] border border-[#10B98144]'
                      : 'bg-[#1F2937] text-[#6B7280]'
                  }`}
                >
                  {val.status}
                </span>
              </div>

              {/* Address / Pubkey */}
              <div className="text-[11px] font-mono text-[#9CA3AF] bg-[#0A0B0E] p-2.5 rounded-md border border-[#1F2937] mb-3.5 truncate">
                <span className="text-[#6B7280]">ADDR:</span> {val.address}
              </div>

              {/* Stake & Commission Details */}
              <div className="space-y-1.5 text-xs text-[#E5E7EB] mb-4">
                <div className="flex justify-between">
                  <span className="text-[#6B7280]">Active Stake:</span>
                  <span className="font-mono font-semibold text-white">
                    {val.activeStakeAura.toLocaleString()} AURA ({stakePercent}%)
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6B7280]">Commission Rate:</span>
                  <span className="font-mono text-[#06B6D4] font-medium">{val.commissionRate}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6B7280]">Last Voted Slot:</span>
                  <span className="font-mono text-[#E5E7EB]">#{val.lastVoteSlot}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6B7280]">Slashing State:</span>
                  <span className={`font-mono ${val.isSlashed ? 'text-[#EF4444] font-bold' : 'text-[#10B981]'}`}>
                    {val.isSlashed ? '⚠️ SLASHED (50%)' : 'Normal (Protected)'}
                  </span>
                </div>
              </div>

              {/* Interactive Node Controls */}
              <div className="flex items-center gap-2 pt-3 border-t border-[#1F2937]">
                <button
                  onClick={() => onToggleValidator(val.id)}
                  className={`flex-1 py-2 px-2.5 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                    isOnline
                      ? 'bg-[#111827] border border-[#1F2937] text-[#E5E7EB] hover:bg-[#1F2937]'
                      : 'bg-[#10B98122] text-[#10B981] border border-[#10B98144] hover:bg-[#10B98133]'
                  }`}
                >
                  <Power className="w-3.5 h-3.5" />
                  {isOnline ? 'Halt Node' : 'Restart Node'}
                </button>

                {!val.isSlashed && (
                  <button
                    onClick={() => onTriggerDoubleVote(val.id)}
                    title="Simulate double-voting equivocation to test protocol slashing"
                    className="py-2 px-2.5 rounded-md text-xs font-semibold bg-[#EF444422] text-[#EF4444] border border-[#EF444444] hover:bg-[#EF444433] flex items-center gap-1 transition"
                  >
                    <ShieldAlert className="w-3.5 h-3.5" /> Slash Test
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
