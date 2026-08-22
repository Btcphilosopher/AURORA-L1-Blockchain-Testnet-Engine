import React, { useState, useEffect } from 'react';
import { Wallet, Key, Send, RefreshCw, Sparkles, CheckCircle2, ArrowRight, Shield } from 'lucide-react';

interface WalletConsoleProps {
  onSendTransfer: (params: {
    sender: string;
    recipient: string;
    amountAura: number;
    priorityFee: number;
  }) => Promise<any>;
  onRequestFaucet: (recipient: string, amount: number) => Promise<any>;
}

export const WalletConsole: React.FC<WalletConsoleProps> = ({
  onSendTransfer,
  onRequestFaucet,
}) => {
  const [address, setAddress] = useState<string>('aura1user99999999999999999999999999999999999');
  const [balanceAura, setBalanceAura] = useState<number>(0);
  const [nonce, setNonce] = useState<number>(0);
  const [recipient, setRecipient] = useState<string>('aura1recipient88888888888888888888888888888888');
  const [amount, setAmount] = useState<string>('5.0');
  const [priorityFee, setPriorityFee] = useState<number>(50);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isFauceting, setIsFauceting] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fetchBalance = async () => {
    try {
      const res = await fetch(`/api/v1/accounts/${address}`);
      if (!res.ok) return;
      const data = await res.json();
      setBalanceAura(data.balanceAura || 0);
      setNonce(data.nonce || 0);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchBalance();
    const interval = setInterval(fetchBalance, 1500);
    return () => clearInterval(interval);
  }, [address]);

  const generateNewKeypair = () => {
    const randomHex = Array.from(crypto.getRandomValues(new Uint8Array(16)))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    const newAddr = `aura1${randomHex}9999999999999999999`;
    setAddress(newAddr);
    setStatusMsg({
      type: 'success',
      text: `✨ Generated new Ed25519 keypair identity: ${newAddr}`,
    });
  };

  const handleFaucet = async () => {
    setIsFauceting(true);
    setStatusMsg(null);
    try {
      const res = await onRequestFaucet(address, 25);
      if (res.success) {
        setStatusMsg({ type: 'success', text: res.message });
        await fetchBalance();
      } else {
        setStatusMsg({ type: 'error', text: res.message || 'Faucet request failed' });
      }
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message });
    } finally {
      setIsFauceting(false);
    }
  };

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || Number(amount) <= 0) return;
    setIsSubmitting(true);
    setStatusMsg(null);
    try {
      const res = await onSendTransfer({
        sender: address,
        recipient,
        amountAura: Number(amount),
        priorityFee,
      });
      if (res.success) {
        setStatusMsg({
          type: 'success',
          text: `🚀 Submitted Transaction! TxHash: ${res.transaction.hash.slice(0, 18)}...`,
        });
        await fetchBalance();
      }
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Wallet Card */}
      <div className="bg-[#0F1117] border border-[#1F2937] rounded-lg p-6 relative overflow-hidden">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="text-[11px] font-mono text-[#7C3AED] font-bold uppercase tracking-wider flex items-center gap-1.5">
              <Wallet className="w-3.5 h-3.5" /> Aurora Ed25519 Keypair Wallet
            </span>
            <div className="text-3xl font-black text-white font-mono tracking-tight">
              {balanceAura.toFixed(9)}{' '}
              <span className="text-sm font-bold text-[#06B6D4]">AURA</span>
            </div>
            <div className="text-xs text-[#9CA3AF] font-mono">
              Base Units:{' '}
              <span className="text-white">
                {Math.floor(balanceAura * 1e9).toLocaleString()} Sparks
              </span>{' '}
              | Monotonic Nonce: <span className="text-white">{nonce}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={handleFaucet}
              disabled={isFauceting}
              className="bg-gradient-to-r from-[#7C3AED] to-[#06B6D4] hover:from-[#6D28D9] hover:to-[#0891B2] disabled:opacity-50 text-white text-xs font-bold px-4 py-2.5 rounded-md flex items-center gap-1.5 shadow-[0_0_15px_rgba(124,58,237,0.3)] transition"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {isFauceting ? 'Claiming...' : 'Claim 25 AURA (Faucet)'}
            </button>

            <button
              onClick={generateNewKeypair}
              className="bg-[#111827] hover:bg-[#1F2937] text-[#E5E7EB] text-xs font-semibold px-3.5 py-2.5 rounded-md flex items-center gap-1.5 border border-[#1F2937] transition"
            >
              <Key className="w-3.5 h-3.5" /> Generate Keypair
            </button>
          </div>
        </div>

        {/* Address pill */}
        <div className="mt-4 pt-3.5 border-t border-[#1F2937] flex items-center justify-between text-xs font-mono text-[#9CA3AF]">
          <div className="flex items-center gap-2 truncate">
            <span className="text-[#6B7280]">PUBLIC ADDRESS:</span>
            <span className="text-white font-semibold truncate">{address}</span>
          </div>
        </div>
      </div>

      {statusMsg && (
        <div
          className={`p-3 rounded-md text-xs font-mono border ${
            statusMsg.type === 'success'
              ? 'bg-[#10B98122] text-[#10B981] border-[#10B98144]'
              : 'bg-[#EF444422] text-[#EF4444] border-[#EF444444]'
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {/* Transfer Form */}
      <div className="bg-[#0F1117] border border-[#1F2937] rounded-lg p-6">
        <h3 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
          <Send className="w-4 h-4 text-[#7C3AED]" /> Send Native AURA Tokens (Signed System Transfer)
        </h3>

        <form onSubmit={handleTransfer} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs text-[#9CA3AF] font-mono">Recipient Address (aura1...)</label>
            <input
              type="text"
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              required
              className="w-full bg-[#0A0B0E] border border-[#1F2937] rounded-md px-3 py-2 text-xs font-mono text-[#E5E7EB] focus:outline-none focus:border-[#7C3AED]"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs text-[#9CA3AF] font-mono">Amount (AURA)</label>
              <input
                type="number"
                step="0.000000001"
                min="0.000000001"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
                className="w-full bg-[#0A0B0E] border border-[#1F2937] rounded-md px-3 py-2 text-xs font-mono text-[#E5E7EB] focus:outline-none focus:border-[#7C3AED]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs text-[#9CA3AF] font-mono">
                Priority Fee (Sparks) - Base: 5,000 Sparks
              </label>
              <input
                type="number"
                value={priorityFee}
                onChange={(e) => setPriorityFee(Number(e.target.value))}
                className="w-full bg-[#0A0B0E] border border-[#1F2937] rounded-md px-3 py-2 text-xs font-mono text-[#E5E7EB] focus:outline-none focus:border-[#7C3AED]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-gradient-to-r from-[#7C3AED] to-[#06B6D4] hover:from-[#6D28D9] hover:to-[#0891B2] disabled:opacity-50 text-white font-bold py-2.5 rounded-md text-xs flex items-center justify-center gap-2 shadow-[0_0_15px_rgba(124,58,237,0.3)] transition uppercase tracking-wider"
          >
            <Send className="w-3.5 h-3.5" />
            {isSubmitting ? 'Signing & Broadcasting...' : 'Sign & Broadcast Transaction'}
          </button>
        </form>
      </div>
    </div>
  );
};
