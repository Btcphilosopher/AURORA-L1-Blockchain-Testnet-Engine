import React, { useState } from 'react';
import { ValidatorNode } from '../types.ts';
import { ShieldCheck, Coins, Percent, ArrowUpRight, CheckCircle2 } from 'lucide-react';

interface StakingHubProps {
  validators: ValidatorNode[];
  onDelegateStake: (params: {
    staker: string;
    validatorId: string;
    amountAura: number;
  }) => Promise<any>;
}

export const StakingHub: React.FC<StakingHubProps> = ({
  validators,
  onDelegateStake,
}) => {
  const [selectedVal, setSelectedVal] = useState<string>(validators[0]?.id || 'val-alpha');
  const [stakeAmount, setStakeAmount] = useState<string>('500');
  const [stakerAddress, setStakerAddress] = useState<string>('aura1user99999999999999999999999999999999999');
  const [isDelegating, setIsDelegating] = useState<boolean>(false);
  const [resultMsg, setResultMsg] = useState<string | null>(null);

  const handleDelegate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stakeAmount || Number(stakeAmount) <= 0) return;
    setIsDelegating(true);
    setResultMsg(null);
    try {
      const res = await onDelegateStake({
        staker: stakerAddress,
        validatorId: selectedVal,
        amountAura: Number(stakeAmount),
      });
      if (res.success) {
        setResultMsg(`🎉 Successfully delegated ${stakeAmount} AURA to validator! Stake Account: ${res.stakeAddress}`);
      }
    } catch (err: any) {
      setResultMsg(`Error: ${err.message}`);
    } finally {
      setIsDelegating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#0F1117] border border-[#1F2937] rounded-lg p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Coins className="w-5 h-5 text-[#7C3AED]" /> Aurora Delegated Proof-of-Stake Hub
          </h2>
          <p className="text-xs text-[#9CA3AF] mt-1 max-w-2xl">
            Delegate native AURA tokens to active consensus validators. Earn disinflationary epoch staking yields (7.5% initial annual inflation) minus validator commission fees.
          </p>
        </div>
      </div>

      {resultMsg && (
        <div className="p-3 rounded-md text-xs font-mono bg-[#10B98122] text-[#10B981] border border-[#10B98144]">
          {resultMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Delegation Form */}
        <div className="lg:col-span-5 bg-[#0F1117] border border-[#1F2937] rounded-lg p-5 space-y-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <ArrowUpRight className="w-4 h-4 text-[#7C3AED]" /> Delegate Stake to Validator
          </h3>

          <form onSubmit={handleDelegate} className="space-y-4 text-xs font-mono">
            <div className="space-y-1.5">
              <label className="text-[#9CA3AF]">Select Target Validator</label>
              <select
                value={selectedVal}
                onChange={(e) => setSelectedVal(e.target.value)}
                className="w-full bg-[#0A0B0E] border border-[#1F2937] rounded-md p-2.5 text-white focus:outline-none focus:border-[#7C3AED]"
              >
                {validators.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.moniker} ({v.commissionRate}% Comm | {v.activeStakeAura.toLocaleString()} AURA)
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-[#9CA3AF]">Staker Address</label>
              <input
                type="text"
                value={stakerAddress}
                onChange={(e) => setStakerAddress(e.target.value)}
                className="w-full bg-[#0A0B0E] border border-[#1F2937] rounded-md p-2.5 text-white focus:outline-none focus:border-[#7C3AED]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[#9CA3AF]">Stake Amount (AURA)</label>
              <input
                type="number"
                value={stakeAmount}
                onChange={(e) => setStakeAmount(e.target.value)}
                min="1"
                className="w-full bg-[#0A0B0E] border border-[#1F2937] rounded-md p-2.5 text-white focus:outline-none focus:border-[#7C3AED]"
              />
            </div>

            <button
              type="submit"
              disabled={isDelegating}
              className="w-full bg-gradient-to-r from-[#7C3AED] to-[#06B6D4] hover:from-[#6D28D9] hover:to-[#0891B2] text-white font-bold py-2.5 rounded-md flex items-center justify-center gap-2 shadow-[0_0_15px_rgba(124,58,237,0.3)] transition uppercase tracking-wider"
            >
              <ShieldCheck className="w-4 h-4" />
              {isDelegating ? 'Delegating...' : 'Delegate AURA Stake'}
            </button>
          </form>
        </div>

        {/* Validator Yield Table */}
        <div className="lg:col-span-7 bg-[#0F1117] border border-[#1F2937] rounded-lg p-5">
          <h3 className="text-sm font-bold text-white mb-3.5 flex items-center gap-2">
            <Percent className="w-4 h-4 text-[#06B6D4]" /> Active Validator Stake & Commission Rates
          </h3>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead>
                <tr className="border-b border-[#1F2937] text-[#6B7280]">
                  <th className="py-2.5">Validator</th>
                  <th className="py-2.5">Active Stake</th>
                  <th className="py-2.5">Commission</th>
                  <th className="py-2.5">Uptime</th>
                  <th className="py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F2937]/70">
                {validators.map((v) => (
                  <tr key={v.id} className="text-[#E5E7EB] hover:bg-[#111827]">
                    <td className="py-3 font-bold text-[#06B6D4]">{v.moniker}</td>
                    <td className="py-3 font-semibold">{v.activeStakeAura.toLocaleString()} AURA</td>
                    <td className="py-3 text-[#F59E0B] font-semibold">{v.commissionRate}%</td>
                    <td className="py-3 text-[#10B981] font-semibold">{v.uptime}%</td>
                    <td className="py-3">
                      <span className="text-[10px] bg-[#10B98122] text-[#10B981] border border-[#10B98144] px-2 py-0.5 rounded font-bold">
                        {v.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
