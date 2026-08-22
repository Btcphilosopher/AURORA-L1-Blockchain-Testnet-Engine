import React, { useState } from 'react';
import { ValidatorNode } from '../types.ts';
import { ShieldAlert, AlertTriangle, Zap, CheckCircle2, RefreshCw } from 'lucide-react';

interface ChaosLabProps {
  validators: ValidatorNode[];
  onTriggerDoubleVote: (id: string) => Promise<any>;
  onTriggerBurst: (count: number) => Promise<any>;
}

export const ChaosLab: React.FC<ChaosLabProps> = ({
  validators,
  onTriggerDoubleVote,
  onTriggerBurst,
}) => {
  const [selectedValidator, setSelectedValidator] = useState<string>('val-epsilon');
  const [logMessages, setLogMessages] = useState<string[]>([]);
  const [isRunningTest, setIsRunningTest] = useState<boolean>(false);

  const addLog = (msg: string) => {
    setLogMessages((prev) => [`[${new Date().toLocaleTimeString()}] ${msg}`, ...prev.slice(0, 15)]);
  };

  const handleDoubleVoteTest = async () => {
    setIsRunningTest(true);
    addLog(`🚨 Injecting Byzantine Double-Vote Equivocation on validator ${selectedValidator}...`);
    try {
      const res = await onTriggerDoubleVote(selectedValidator);
      addLog(res.message);
    } catch (err: any) {
      addLog(`Error: ${err.message}`);
    } finally {
      setIsRunningTest(false);
    }
  };

  const handleBurstTest = async (count: number) => {
    setIsRunningTest(true);
    addLog(`⚡ Flooding network with burst of ${count} parallel transactions...`);
    try {
      const res = await onTriggerBurst(count);
      addLog(`✅ Injected ${res.injectedCount} transactions! Mempool updated.`);
    } catch (err: any) {
      addLog(`Error: ${err.message}`);
    } finally {
      setIsRunningTest(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#0F1117] border border-[#1F2937] rounded-lg p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-[#EF4444]" /> Adversarial Chaos & Fault Injection Lab
          </h2>
          <p className="text-xs text-[#9CA3AF] mt-1 max-w-2xl">
            Simulate Byzantine consensus attacks, double-voting equivocation, network floods, and validator partitions to verify that Aurora fail-closed security rules execute properly.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Chaos Action Cards */}
        <div className="lg:col-span-6 space-y-4">
          {/* Equivocation / Slashing Test */}
          <div className="bg-[#0F1117] border border-[#1F2937] rounded-lg p-5 space-y-3">
            <div className="flex items-center gap-2 text-[#EF4444] font-bold text-sm">
              <AlertTriangle className="w-4 h-4" /> Double-Voting Equivocation Attack
            </div>
            <p className="text-xs text-[#9CA3AF]">
              Instructs a validator to sign two conflicting block votes at the identical slot height. The BFT engine must detect the violation, fail-closed, and slash 50% of the validator's stake.
            </p>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={selectedValidator}
                onChange={(e) => setSelectedValidator(e.target.value)}
                className="bg-[#0A0B0E] border border-[#1F2937] rounded-md p-2 text-xs font-mono text-[#E5E7EB] focus:outline-none focus:border-[#7C3AED]"
              >
                {validators.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.moniker} ({v.activeStakeAura.toLocaleString()} AURA)
                  </option>
                ))}
              </select>

              <button
                onClick={handleDoubleVoteTest}
                disabled={isRunningTest}
                className="bg-[#EF4444] hover:bg-[#DC2626] disabled:opacity-50 text-white font-bold text-xs px-4 py-2 rounded-md transition shadow-[0_0_15px_rgba(239,68,68,0.3)] uppercase tracking-wider"
              >
                Execute Double-Sign Attack
              </button>
            </div>
          </div>

          {/* High Load Stress Test */}
          <div className="bg-[#0F1117] border border-[#1F2937] rounded-lg p-5 space-y-3">
            <div className="flex items-center gap-2 text-[#F59E0B] font-bold text-sm">
              <Zap className="w-4 h-4" /> Mempool Flood & Parallel DAG Stress
            </div>
            <p className="text-xs text-[#9CA3AF]">
              Injects synthetic transactions simultaneously touching disjoint and overlapping accounts to verify the parallel DAG scheduler and rate limits.
            </p>

            <div className="flex items-center gap-2.5">
              <button
                onClick={() => handleBurstTest(25)}
                disabled={isRunningTest}
                className="bg-[#F59E0B] hover:bg-[#D97706] text-black font-bold text-xs px-3.5 py-2 rounded-md transition shadow-[0_0_15px_rgba(245,158,11,0.2)]"
              >
                +25 Txs
              </button>
              <button
                onClick={() => handleBurstTest(50)}
                disabled={isRunningTest}
                className="bg-[#F59E0B] hover:bg-[#D97706] text-black font-bold text-xs px-3.5 py-2 rounded-md transition shadow-[0_0_15px_rgba(245,158,11,0.2)]"
              >
                +50 Txs
              </button>
              <button
                onClick={() => handleBurstTest(100)}
                disabled={isRunningTest}
                className="bg-gradient-to-r from-[#7C3AED] to-[#06B6D4] text-white font-bold text-xs px-4 py-2 rounded-md transition shadow-[0_0_15px_rgba(124,58,237,0.3)]"
              >
                +100 Txs Stress
              </button>
            </div>
          </div>
        </div>

        {/* Real-time Adversarial Audit Log */}
        <div className="lg:col-span-6 bg-[#0F1117] border border-[#1F2937] rounded-lg p-5 flex flex-col">
          <h3 className="text-sm font-bold text-white mb-3 font-mono flex items-center justify-between">
            <span className="text-[#06B6D4]">🛡️ Protocol Security & Slashing Telemetry</span>
            <span className="text-xs font-normal text-[#9CA3AF]">Fail-Closed Verification</span>
          </h3>

          <div className="bg-[#0A0B0E] rounded-md p-3 font-mono text-xs text-[#E5E7EB] flex-1 min-h-[220px] max-h-[300px] overflow-y-auto space-y-2 border border-[#1F2937]">
            {logMessages.length === 0 ? (
              <div className="text-[#6B7280] text-center py-12">
                No adversarial events triggered yet. Select an attack scenario on the left to verify protocol defenses.
              </div>
            ) : (
              logMessages.map((log, idx) => (
                <div key={idx} className="leading-relaxed border-b border-[#1F2937]/50 pb-1">
                  {log}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
