import React from 'react';
import { NetworkMetrics } from '../types.ts';
import { Activity, Clock, Cpu, Pause, Play, ShieldCheck, Zap } from 'lucide-react';

interface HeaderProps {
  metrics: NetworkMetrics | null;
  isRunning: boolean;
  onToggleEngine: () => void;
  onSpeedChange: (speed: number) => void;
}

export const Header: React.FC<HeaderProps> = ({
  metrics,
  isRunning,
  onToggleEngine,
  onSpeedChange,
}) => {
  return (
    <header className="bg-[#0F1117] border-b border-[#1F2937] sticky top-0 z-40 px-4 sm:px-8 py-3">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
        {/* Brand & Protocol Tag */}
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 sm:w-9 sm:h-9 bg-gradient-to-br from-[#7C3AED] to-[#06B6D4] rounded-lg shadow-[0_0_15px_rgba(124,58,237,0.4)] flex items-center justify-center">
            <span className="text-white font-black text-sm tracking-tighter">⚡</span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-bold tracking-tight text-white">
                AURORA <span className="font-light text-[#9CA3AF]">L1</span>
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded font-mono bg-[#10B98122] text-[#10B981] border border-[#10B98144] flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] animate-pulse"></span>
                TESTNET_V0.4.1
              </span>
            </div>
            <p className="text-[11px] text-[#6B7280] font-mono">
              Proof-of-Stake • 400ms Slot • Decimals: 9 (Sparks)
            </p>
          </div>
        </div>

        {/* Live Metrics Telemetry Badges */}
        {metrics && (
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 text-xs">
            {/* Epoch Progress */}
            <div className="bg-[#111827] border border-[#1F2937] rounded-md px-3 py-1.5 flex flex-col justify-center">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[10px] uppercase tracking-wider text-[#6B7280] font-semibold">
                  Epoch {metrics.currentEpoch} Progress
                </span>
                <span className="text-[10px] font-mono text-[#06B6D4] font-bold">
                  {metrics.epochProgress}%
                </span>
              </div>
              <div className="w-32 sm:w-36 h-1 bg-[#1F2937] mt-1 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#7C3AED] to-[#06B6D4]"
                  style={{ width: `${Math.min(100, Math.max(0, metrics.epochProgress))}%` }}
                ></div>
              </div>
            </div>

            {/* Live TPS */}
            <div className="bg-[#111827] border border-[#1F2937] rounded-md px-3 py-1.5 flex items-center gap-2">
              <Zap className="w-3.5 h-3.5 text-[#06B6D4]" />
              <div>
                <div className="text-[10px] text-[#6B7280] font-semibold uppercase tracking-wider">
                  Throughput
                </div>
                <div className="font-mono text-white font-bold">
                  {metrics.tps} <span className="text-[10px] text-[#6B7280]">TPS</span>{' '}
                  <span className="text-[10px] text-[#9CA3AF] font-normal">
                    (Peak: {metrics.peakTps})
                  </span>
                </div>
              </div>
            </div>

            {/* Supermajority Quorum */}
            <div className="bg-[#111827] border border-[#1F2937] rounded-md px-3 py-1.5 flex items-center gap-2">
              <ShieldCheck className="w-3.5 h-3.5 text-[#10B981]" />
              <div>
                <div className="text-[10px] text-[#6B7280] font-semibold uppercase tracking-wider">
                  BFT Quorum
                </div>
                <div className="font-mono text-[#10B981] font-bold">
                  {metrics.supermajorityPercentage}%{' '}
                  <span className="text-[10px] text-[#6B7280] font-normal">(&ge; 66.7% Req)</span>
                </div>
              </div>
            </div>

            {/* Verifiable Clock Seq */}
            <div className="hidden xl:flex bg-[#111827] border border-[#1F2937] rounded-md px-3 py-1.5 items-center gap-2">
              <Cpu className="w-3.5 h-3.5 text-[#7C3AED]" />
              <div>
                <div className="text-[10px] text-[#6B7280] font-semibold uppercase tracking-wider">
                  Verifiable Clock
                </div>
                <div className="font-mono text-[#7C3AED] font-bold">
                  {metrics.verifiableClockSeq.toLocaleString()}{' '}
                  <span className="text-[10px] text-[#6B7280]">ticks</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Engine Controls */}
        <div className="flex items-center gap-2">
          <button
            onClick={onToggleEngine}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-all ${
              isRunning
                ? 'bg-[#F59E0B22] text-[#F59E0B] border border-[#F59E0B44] hover:bg-[#F59E0B33]'
                : 'bg-[#10B98122] text-[#10B981] border border-[#10B98144] hover:bg-[#10B98133]'
            }`}
          >
            {isRunning ? (
              <>
                <Pause className="w-3.5 h-3.5" /> Pause Consensus
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" /> Resume Engine
              </>
            )}
          </button>

          <select
            onChange={(e) => onSpeedChange(Number(e.target.value))}
            defaultValue="400"
            className="bg-[#111827] border border-[#1F2937] text-[#E5E7EB] text-xs rounded-md px-2.5 py-1.5 font-mono focus:outline-none focus:border-[#7C3AED]"
          >
            <option value="150">⚡ 150ms (Ultra)</option>
            <option value="400">⏱️ 400ms (Default)</option>
            <option value="800">🐢 800ms (Slow)</option>
          </select>
        </div>
      </div>
    </header>
  );
};
