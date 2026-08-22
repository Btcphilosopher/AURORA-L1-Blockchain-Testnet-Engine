import React, { useState } from 'react';
import { Terminal, Send, Copy, Check, Code } from 'lucide-react';

export const RpcPlayground: React.FC = () => {
  const [method, setMethod] = useState<string>('aurora_getBlockHeight');
  const [params, setParams] = useState<string>('[]');
  const [response, setResponse] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  // Simulated CLI State
  const [cliInput, setCliInput] = useState<string>('aurora balance aura1faucet111111111111111111111111111111111');
  const [cliHistory, setCliHistory] = useState<{ cmd: string; output: string }[]>([
    {
      cmd: 'aurora --version',
      output: 'aurora-cli 0.1.0 (Aurora Layer-1 Rust Protocol)',
    },
  ]);

  const presetMethods = [
    { method: 'aurora_getBlockHeight', params: '[]' },
    { method: 'aurora_getEpoch', params: '[]' },
    { method: 'aurora_getLatestBlockhash', params: '[]' },
    { method: 'aurora_getBalance', params: '["aura1faucet111111111111111111111111111111111"]' },
    { method: 'aurora_getValidatorSet', params: '[]' },
    { method: 'aurora_getBlock', params: '[1]' },
  ];

  const handleExecuteRpc = async () => {
    setIsLoading(true);
    try {
      let parsedParams = [];
      try {
        parsedParams = JSON.parse(params);
      } catch {
        parsedParams = [];
      }

      const res = await fetch('/api/rpc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          method,
          params: parsedParams,
          id: 1,
        }),
      });
      const data = await res.json();
      setResponse(JSON.stringify(data, null, 2));
    } catch (err: any) {
      setResponse(JSON.stringify({ error: err.message }, null, 2));
    } finally {
      setIsLoading(false);
    }
  };

  const handleExecuteCli = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cliInput.trim()) return;

    const cmd = cliInput.trim();
    let output = '';

    if (cmd.startsWith('aurora balance')) {
      const parts = cmd.split(' ');
      const addr = parts[2] || 'aura1faucet111111111111111111111111111111111';
      try {
        const res = await fetch(`/api/v1/accounts/${addr}`);
        const data = await res.json();
        output = `💰 Balance: ${data.balanceAura.toFixed(9)} AURA (${data.balance} Sparks)\n🔑 Monotonic Nonce: ${data.nonce}\n🏛️ Owner: ${data.owner}`;
      } catch {
        output = 'Error querying account balance';
      }
    } else if (cmd.startsWith('aurora validator')) {
      output = `🛡️ Aurora Validator Set (Epoch 0):\n  • aurora-val-alpha   | Stake: 100,000 AURA | Status: Active | Commission: 5.0%\n  • aurora-val-beta    | Stake:  80,000 AURA | Status: Active | Commission: 7.0%\n  • aurora-val-gamma   | Stake:  75,000 AURA | Status: Active | Commission: 4.0%\n  • aurora-val-delta   | Stake:  60,000 AURA | Status: Active | Commission: 8.0%\n  • aurora-val-epsilon | Stake:  50,000 AURA | Status: Active | Commission: 3.0%`;
    } else if (cmd.startsWith('aurora keygen')) {
      output = `✨ Generated new Ed25519 keypair!\n🔑 Address: aura1${Math.random().toString(16).slice(2, 10)}9999999999999999999\n💾 Saved to: id.json`;
    } else {
      output = `aurora: command executed successfully for '${cmd}'`;
    }

    setCliHistory((prev) => [...prev, { cmd, output }]);
    setCliInput('');
  };

  const copyCurl = () => {
    const curl = `curl -X POST http://127.0.0.1:3000/api/rpc \\
  -H "Content-Type: application/json" \\
  -d '{"jsonrpc":"2.0","method":"${method}","params":${params},"id":1}'`;
    navigator.clipboard.writeText(curl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#0F1117] border border-[#1F2937] rounded-lg p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Code className="w-5 h-5 text-[#7C3AED]" /> JSON-RPC 2.0 & CLI Terminal Playground
          </h2>
          <p className="text-xs text-[#9CA3AF] mt-1">
            Directly invoke Aurora L1 RPC methods or run simulated <code className="text-[#06B6D4] font-mono">aurora</code> CLI commands against the live node.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* RPC Dispatcher */}
        <div className="lg:col-span-6 space-y-4">
          <div className="bg-[#0F1117] border border-[#1F2937] rounded-lg p-5 space-y-4">
            <h3 className="text-xs font-bold text-[#9CA3AF] uppercase tracking-wider">
              JSON-RPC 2.0 Request
            </h3>

            {/* Presets */}
            <div className="flex flex-wrap gap-1.5">
              {presetMethods.map((p) => (
                <button
                  key={p.method}
                  onClick={() => {
                    setMethod(p.method);
                    setParams(p.params);
                  }}
                  className={`text-[11px] font-mono px-2.5 py-1 rounded transition ${
                    method === p.method
                      ? 'bg-[#7C3AED] text-white font-bold shadow-[0_0_10px_rgba(124,58,237,0.4)]'
                      : 'bg-[#111827] text-[#9CA3AF] hover:bg-[#1F2937] border border-[#1F2937]'
                  }`}
                >
                  {p.method}
                </button>
              ))}
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-mono text-[#9CA3AF]">Method</label>
              <input
                type="text"
                value={method}
                onChange={(e) => setMethod(e.target.value)}
                className="w-full bg-[#0A0B0E] border border-[#1F2937] rounded-md p-2 text-xs font-mono text-[#E5E7EB] focus:outline-none focus:border-[#7C3AED]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-mono text-[#9CA3AF]">Params (JSON Array)</label>
              <input
                type="text"
                value={params}
                onChange={(e) => setParams(e.target.value)}
                className="w-full bg-[#0A0B0E] border border-[#1F2937] rounded-md p-2 text-xs font-mono text-[#E5E7EB] focus:outline-none focus:border-[#7C3AED]"
              />
            </div>

            <div className="flex items-center gap-2.5">
              <button
                onClick={handleExecuteRpc}
                disabled={isLoading}
                className="flex-1 bg-gradient-to-r from-[#7C3AED] to-[#06B6D4] hover:from-[#6D28D9] hover:to-[#0891B2] text-white font-bold py-2 rounded-md text-xs flex items-center justify-center gap-1.5 shadow-[0_0_15px_rgba(124,58,237,0.3)] transition uppercase tracking-wider"
              >
                <Send className="w-3.5 h-3.5" />
                {isLoading ? 'Executing...' : 'Send RPC Request'}
              </button>

              <button
                onClick={copyCurl}
                className="bg-[#111827] hover:bg-[#1F2937] text-[#E5E7EB] font-semibold px-3.5 py-2 rounded-md text-xs flex items-center gap-1.5 border border-[#1F2937] transition"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#10B981]" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied!' : 'Copy cURL'}
              </button>
            </div>

            {/* Response Output */}
            <div className="mt-4">
              <div className="text-[11px] font-mono text-[#9CA3AF] mb-1">Response:</div>
              <pre className="bg-[#0A0B0E] border border-[#1F2937] p-3 rounded-md text-xs font-mono text-[#10B981] max-h-56 overflow-y-auto whitespace-pre-wrap">
                {response || '// Click "Send RPC Request" to execute'}
              </pre>
            </div>
          </div>
        </div>

        {/* CLI Terminal Simulator */}
        <div className="lg:col-span-6 bg-[#0A0B0E] border border-[#1F2937] rounded-lg p-5 flex flex-col font-mono text-xs shadow-2xl">
          <div className="flex items-center justify-between pb-3 border-b border-[#1F2937] mb-3 text-[#9CA3AF]">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-[#7C3AED]" />
              <span className="font-bold text-white">aurora-cli Terminal</span>
            </div>
            <span className="text-[10px] text-[#6B7280]">v0.1.0-devnet</span>
          </div>

          <div className="flex-1 overflow-y-auto space-y-3 min-h-[300px] max-h-[380px] pr-1">
            {cliHistory.map((item, i) => (
              <div key={i} className="space-y-1">
                <div className="text-[#06B6D4] font-bold">$ {item.cmd}</div>
                <div className="text-[#E5E7EB] whitespace-pre-wrap pl-2 border-l border-[#1F2937]">
                  {item.output}
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={handleExecuteCli} className="mt-3 pt-3 border-t border-[#1F2937] flex items-center gap-2">
            <span className="text-[#06B6D4] font-bold">$</span>
            <input
              type="text"
              value={cliInput}
              onChange={(e) => setCliInput(e.target.value)}
              placeholder="e.g. aurora balance <ADDR>, aurora validator, aurora keygen"
              className="flex-1 bg-transparent text-[#E5E7EB] focus:outline-none text-xs"
            />
            <button type="submit" className="text-[#06B6D4] hover:text-[#38BDF8]">
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
