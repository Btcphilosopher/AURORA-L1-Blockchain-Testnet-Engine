import React, { useState, useEffect } from 'react';
import { Header } from './components/Header.tsx';
import { NetworkMesh } from './components/NetworkMesh.tsx';
import { ParallelExecutionDAG } from './components/ParallelExecutionDAG.tsx';
import { BlockExplorer } from './components/BlockExplorer.tsx';
import { WalletConsole } from './components/WalletConsole.tsx';
import { StakingHub } from './components/StakingHub.tsx';
import { ChaosLab } from './components/ChaosLab.tsx';
import { RpcPlayground } from './components/RpcPlayground.tsx';
import { RustCodeViewer } from './components/RustCodeViewer.tsx';
import { Block, ExecutionDAGNode, NetworkMetrics, ValidatorNode } from './types.ts';
import {
  ShieldCheck,
  Cpu,
  Box,
  Wallet,
  Coins,
  ShieldAlert,
  Terminal,
  FileCode,
} from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState<string>('mesh');
  const [metrics, setMetrics] = useState<NetworkMetrics | null>(null);
  const [validators, setValidators] = useState<ValidatorNode[]>([]);
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [dagNodes, setDagNodes] = useState<ExecutionDAGNode[]>([]);
  const [isRunning, setIsRunning] = useState<boolean>(true);

  // Poll metrics & validators regularly
  const fetchState = async () => {
    try {
      const [metricsRes, valRes, blocksRes, dagRes] = await Promise.all([
        fetch('/api/v1/metrics'),
        fetch('/api/v1/validators'),
        fetch('/api/v1/blocks?limit=30'),
        fetch('/api/v1/dag'),
      ]);

      if (!metricsRes.ok || !valRes.ok || !blocksRes.ok || !dagRes.ok) {
        return;
      }

      const [metricsData, valData, blocksData, dagData] = await Promise.all([
        metricsRes.json(),
        valRes.json(),
        blocksRes.json(),
        dagRes.json(),
      ]);

      setMetrics(metricsData);
      setValidators(valData);
      setBlocks(blocksData);
      setDagNodes(dagData);
    } catch (err) {
      console.error('Fetch error:', err);
    }
  };

  useEffect(() => {
    fetchState();
    const interval = setInterval(fetchState, 500);

    // EventSource for real-time push
    const evtSource = new EventSource('/api/events');
    evtSource.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        if (payload.type === 'newBlock') {
          setBlocks((prev) => [payload.data, ...prev.slice(0, 35)]);
        }
        if (payload.type === 'metricsUpdate') {
          setMetrics(payload.data);
        }
      } catch (e) {
        console.error(e);
      }
    };

    return () => {
      clearInterval(interval);
      evtSource.close();
    };
  }, []);

  const handleToggleEngine = async () => {
    try {
      const res = await fetch('/api/v1/engine/control', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'toggle' }),
      });
      const data = await res.json();
      setIsRunning(data.isRunning);
    } catch (err) {
      console.error(err);
    }
  };

  const handleSpeedChange = async (speed: number) => {
    try {
      await fetch('/api/v1/engine/control', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slotDurationMs: speed }),
      });
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleValidator = async (id: string) => {
    try {
      await fetch(`/api/v1/validator/${id}/toggle`, { method: 'POST' });
      fetchState();
    } catch (err) {
      console.error(err);
    }
  };

  const handleTriggerDoubleVote = async (id: string) => {
    const res = await fetch('/api/v1/chaos/double-vote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ validatorId: id }),
    });
    fetchState();
    return res.json();
  };

  const handleTriggerBurst = async (count: number) => {
    const res = await fetch('/api/v1/tx/burst', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ count }),
    });
    fetchState();
    return res.json();
  };

  const handleSendTransfer = async (params: any) => {
    const res = await fetch('/api/v1/transfer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    fetchState();
    return res.json();
  };

  const handleRequestFaucet = async (recipient: string, amount: number) => {
    const res = await fetch('/api/v1/faucet', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ recipient, amount }),
    });
    fetchState();
    return res.json();
  };

  const handleDelegateStake = async (params: any) => {
    const res = await fetch('/api/v1/stake/delegate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    fetchState();
    return res.json();
  };

  const tabs = [
    { id: 'mesh', label: 'Consensus Mesh', icon: ShieldCheck },
    { id: 'dag', label: 'Parallel DAG', icon: Cpu },
    { id: 'ledger', label: 'Ledger Explorer', icon: Box },
    { id: 'wallet', label: 'Wallet & Faucet', icon: Wallet },
    { id: 'staking', label: 'Staking & Yields', icon: Coins },
    { id: 'chaos', label: 'Chaos & Security Lab', icon: ShieldAlert },
    { id: 'rpc', label: 'JSON-RPC & CLI', icon: Terminal },
    { id: 'rust', label: 'Rust Codebase', icon: FileCode },
  ];

  return (
    <div className="min-h-screen bg-[#0A0B0E] text-[#E5E7EB] font-sans flex flex-col selection:bg-[#7C3AED] selection:text-white">
      <Header
        metrics={metrics}
        isRunning={isRunning}
        onToggleEngine={handleToggleEngine}
        onSpeedChange={handleSpeedChange}
      />

      {/* Navigation Sub-header */}
      <div className="bg-[#0F1117] border-b border-[#1F2937] px-4 sticky top-16 z-30 shadow-md">
        <div className="max-w-7xl mx-auto flex space-x-1.5 overflow-x-auto py-2.5 scrollbar-none">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                  isActive
                    ? 'bg-gradient-to-r from-[#7C3AED] to-[#06B6D4] text-white shadow-[0_0_15px_rgba(124,58,237,0.35)] font-bold'
                    : 'text-[#9CA3AF] hover:text-white hover:bg-[#1F2937]/60'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6">
        {activeTab === 'mesh' && (
          <NetworkMesh
            validators={validators}
            currentSlot={metrics?.currentSlot || 0}
            latestBlock={blocks[0] || null}
            onToggleValidator={handleToggleValidator}
            onTriggerDoubleVote={handleTriggerDoubleVote}
          />
        )}

        {activeTab === 'dag' && (
          <ParallelExecutionDAG
            dagNodes={dagNodes}
            onTriggerBurst={handleTriggerBurst}
          />
        )}

        {activeTab === 'ledger' && <BlockExplorer blocks={blocks} />}

        {activeTab === 'wallet' && (
          <WalletConsole
            onSendTransfer={handleSendTransfer}
            onRequestFaucet={handleRequestFaucet}
          />
        )}

        {activeTab === 'staking' && (
          <StakingHub
            validators={validators}
            onDelegateStake={handleDelegateStake}
          />
        )}

        {activeTab === 'chaos' && (
          <ChaosLab
            validators={validators}
            onTriggerDoubleVote={handleTriggerDoubleVote}
            onTriggerBurst={handleTriggerBurst}
          />
        )}

        {activeTab === 'rpc' && <RpcPlayground />}

        {activeTab === 'rust' && <RustCodeViewer />}
      </main>

      {/* Protocol Footer */}
      <footer className="border-t border-[#1F2937] bg-[#0A0B0E] px-6 py-4 mt-auto">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#6B7280] font-mono">
          <div className="flex items-center gap-2">
            <span className="text-[#7C3AED] font-bold">[AURORA L1]</span>
            <span>400ms BFT PoS • Parallel Execution Engine • Testnet v0.4.1</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-[#9CA3AF]">Latency: <strong className="text-[#10B981]">18ms</strong></span>
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] animate-pulse"></span>
              <span className="text-[#10B981]">Operational</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
