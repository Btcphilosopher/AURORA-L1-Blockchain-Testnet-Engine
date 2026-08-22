import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { AuroraL1Engine } from './src/server/engine.js';
import fs from 'fs';
import crypto from 'crypto';

// Polyfill BigInt serialization globally to prevent any JSON.stringify crashes
if (typeof BigInt !== 'undefined' && !(BigInt.prototype as any).toJSON) {
  (BigInt.prototype as any).toJSON = function () {
    return this.toString();
  };
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Instantiate Aurora Protocol Engine
  const engine = new AuroraL1Engine();

  // --- API Routes ---

  // Health check
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', chainId: engine.chainId, slot: engine.currentSlot });
  });

  // Network Telemetry & Metrics
  app.get('/api/v1/metrics', (req, res) => {
    res.json(engine.getMetrics());
  });

  // Recent Blocks
  app.get('/api/v1/blocks', (req, res) => {
    const limit = parseInt(req.query.limit as string) || 25;
    const blocks = engine.blocks.slice(-limit).reverse();
    res.json(blocks);
  });

  // Single Block by Slot or Hash
  app.get('/api/v1/blocks/:identifier', (req, res) => {
    const id = req.params.identifier;
    const block = engine.blocks.find(
      (b) => b.hash === id || b.header.slot.toString() === id
    );
    if (!block) {
      return res.status(404).json({ error: 'Block not found' });
    }
    res.json(block);
  });

  // Validators Set
  app.get('/api/v1/validators', (req, res) => {
    const vals = Array.from(engine.validators.values()).map((v) => ({
      ...v,
      activeStake: v.activeStake.toString(),
      activeStakeAura: Number(v.activeStake / 1_000_000_000n),
    }));
    res.json(vals);
  });

  // Account Query
  app.get('/api/v1/accounts/:address', (req, res) => {
    const addr = req.params.address;
    const acc = engine.accounts.get(addr);
    if (!acc) {
      return res.json({
        address: addr,
        balance: '0',
        balanceAura: 0,
        nonce: 0,
        owner: 'aura1systemprogram11111111111111111111111111',
        executable: false,
      });
    }
    res.json({
      ...acc,
      balance: acc.balance.toString(),
      balanceAura: Number(acc.balance) / 1e9,
    });
  });

  // Transaction Query
  app.get('/api/v1/tx/:hash', (req, res) => {
    const hash = req.params.hash;
    const receipt = engine.receipts.get(hash);
    const pending = engine.mempool.get(hash);

    if (receipt) {
      return res.json({ status: 'executed', receipt });
    }
    if (pending) {
      return res.json({ status: 'pending', transaction: pending });
    }
    res.status(404).json({ error: 'Transaction not found' });
  });

  // Faucet Request
  app.post('/api/v1/faucet', (req, res) => {
    const { recipient, amount } = req.body;
    if (!recipient) {
      return res.status(400).json({ error: 'Recipient address required' });
    }
    const result = engine.faucetRequest(recipient, amount || 10);
    res.json(result);
  });

  // Transfer Submit
  app.post('/api/v1/transfer', (req, res) => {
    const { sender, recipient, amountAura, priorityFee } = req.body;
    if (!sender || !recipient || !amountAura) {
      return res.status(400).json({ error: 'Missing transfer parameters' });
    }

    const lastBlock = engine.blocks[engine.blocks.length - 1];
    const amountSparks = BigInt(Math.floor(amountAura * 1e9));

    const senderAcc = engine.accounts.get(sender);
    const nonce = senderAcc ? senderAcc.nonce : 0;

    const tx = engine.submitTransaction({
      version: 1,
      chainId: engine.chainId,
      feePayer: sender,
      baseFee: 5000,
      priorityFee: priorityFee || 50,
      computeUnitLimit: 100_000,
      recentBlockHash: lastBlock.hash,
      nonce,
      accessList: {
        readAccounts: [],
        writeAccounts: [sender, recipient],
      },
      instructions: [
        {
          programId: 'aura1systemprogram11111111111111111111111111',
          accounts: [sender, recipient],
          type: 'Transfer',
          params: { recipient, amount: amountSparks.toString() },
        },
      ],
      signature: '0x' + crypto.randomBytes(64).toString('hex'),
    });

    res.json({ success: true, transaction: tx });
  });

  // Stake / Delegate
  app.post('/api/v1/stake/delegate', (req, res) => {
    const { staker, validatorId, amountAura } = req.body;
    const val = engine.validators.get(validatorId);
    if (!val) {
      return res.status(404).json({ error: 'Validator not found' });
    }

    const stakeAddr = `aura1stake${crypto.randomBytes(8).toString('hex')}111111111111`;
    const amountSparks = BigInt(Math.floor(amountAura * 1e9));
    const lastBlock = engine.blocks[engine.blocks.length - 1];

    const tx = engine.submitTransaction({
      version: 1,
      chainId: engine.chainId,
      feePayer: staker,
      baseFee: 5000,
      priorityFee: 100,
      computeUnitLimit: 100_000,
      recentBlockHash: lastBlock.hash,
      nonce: Date.now(),
      accessList: {
        readAccounts: [],
        writeAccounts: [staker, stakeAddr, val.address],
      },
      instructions: [
        {
          programId: 'aura1stakeprogram111111111111111111111111111',
          accounts: [staker, stakeAddr, val.address],
          type: 'Delegate',
          params: { validatorPubkey: val.pubkey, stakeAddress: stakeAddr, amount: amountSparks.toString() },
        },
      ],
      signature: '0x' + crypto.randomBytes(64).toString('hex'),
    });

    res.json({ success: true, stakeAddress: stakeAddr, txHash: tx.hash });
  });

  // Transaction Burst Generator (Load & Stress Test)
  app.post('/api/v1/tx/burst', (req, res) => {
    const count = parseInt(req.body.count) || 25;
    const injected = engine.injectTransactionBurst(count);
    res.json({ success: true, injectedCount: injected, mempoolSize: engine.mempool.size });
  });

  // DAG & Parallel Execution Trace
  app.get('/api/v1/dag', (req, res) => {
    res.json(engine.latestDAGNodes);
  });

  // Adversarial Equivocation / Double Vote Slashing
  app.post('/api/v1/chaos/double-vote', (req, res) => {
    const { validatorId } = req.body;
    const result = engine.injectAdversarialDoubleVote(validatorId || 'val-epsilon');
    res.json(result);
  });

  // Toggle Validator Online/Offline
  app.post('/api/v1/validator/:id/toggle', (req, res) => {
    const val = engine.validators.get(req.params.id);
    if (!val) return res.status(404).json({ error: 'Validator not found' });
    val.status = val.status === 'online' ? 'offline' : 'online';
    res.json({ success: true, status: val.status, moniker: val.moniker });
  });

  // Toggle Engine Running State / Speed
  app.post('/api/v1/engine/control', (req, res) => {
    const { action, slotDurationMs } = req.body;
    if (action === 'toggle') {
      const running = engine.toggleRunning();
      return res.json({ isRunning: running });
    }
    if (slotDurationMs) {
      engine.setSpeed(Number(slotDurationMs));
      return res.json({ slotDurationMs: engine.slotDurationMs });
    }
    res.json({ isRunning: engine.isRunning, slotDurationMs: engine.slotDurationMs });
  });

  // Rust Source Tree Explorer Endpoint (Allows frontend to view and read all crate source files)
  app.get('/api/v1/rust-code', (req, res) => {
    const filePath = req.query.path as string;
    const baseDir = path.join(process.cwd(), 'aurora');

    if (!filePath) {
      // Return tree of crates
      const getFiles = (dir: string, base: string = ''): string[] => {
        let results: string[] = [];
        if (!fs.existsSync(dir)) return results;
        const list = fs.readdirSync(dir);
        for (const file of list) {
          const fullPath = path.join(dir, file);
          const relPath = path.join(base, file);
          const stat = fs.statSync(fullPath);
          if (stat && stat.isDirectory()) {
            if (file !== 'target' && file !== '.git') {
              results = results.concat(getFiles(fullPath, relPath));
            }
          } else {
            results.push(relPath);
          }
        }
        return results;
      };

      try {
        const fileList = getFiles(baseDir);
        return res.json({ files: fileList });
      } catch (err: any) {
        return res.status(500).json({ error: err.message });
      }
    }

    // Return specific file content
    const safePath = path.normalize(filePath).replace(/^(\.\.[\/\\])+/, '');
    const fullTarget = path.join(baseDir, safePath);

    if (!fs.existsSync(fullTarget)) {
      return res.status(404).json({ error: 'File not found' });
    }

    try {
      const content = fs.readFileSync(fullTarget, 'utf-8');
      res.json({ path: safePath, content });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Standard JSON-RPC 2.0 Endpoint
  app.post('/api/rpc', (req, res) => {
    const { jsonrpc, method, params, id } = req.body;
    if (jsonrpc !== '2.0') {
      return res.json({ jsonrpc: '2.0', error: { code: -32600, message: 'Invalid Request' }, id });
    }

    switch (method) {
      case 'aurora_getBlockHeight':
      case 'getBlockHeight':
        return res.json({ jsonrpc: '2.0', result: engine.currentSlot, id });

      case 'aurora_getEpoch':
      case 'getEpoch':
        return res.json({ jsonrpc: '2.0', result: engine.currentEpoch, id });

      case 'aurora_getLatestBlockhash':
      case 'getLatestBlockhash': {
        const lastBlock = engine.blocks[engine.blocks.length - 1];
        return res.json({
          jsonrpc: '2.0',
          result: {
            blockhash: lastBlock.hash,
            lastValidBlockHeight: engine.currentSlot + 150,
          },
          id,
        });
      }

      case 'aurora_getBalance':
      case 'getBalance': {
        const addr = Array.isArray(params) ? params[0] : params?.address;
        const acc = engine.accounts.get(addr);
        const bal = acc ? acc.balance.toString() : '0';
        return res.json({ jsonrpc: '2.0', result: { sparks: bal, aura: Number(bal) / 1e9 }, id });
      }

      case 'aurora_getAccount':
      case 'getAccount': {
        const addr = Array.isArray(params) ? params[0] : params?.address;
        const acc = engine.accounts.get(addr);
        return res.json({ jsonrpc: '2.0', result: acc ? { ...acc, balance: acc.balance.toString() } : null, id });
      }

      case 'aurora_getBlock':
      case 'getBlock': {
        const slotOrHash = Array.isArray(params) ? params[0] : params?.slot;
        const block = engine.blocks.find(
          (b) => b.hash === slotOrHash || b.header.slot.toString() === slotOrHash?.toString()
        );
        return res.json({ jsonrpc: '2.0', result: block || null, id });
      }

      case 'aurora_getValidatorSet':
      case 'getValidatorSet': {
        const vals = Array.from(engine.validators.values()).map((v) => ({
          ...v,
          activeStake: v.activeStake.toString(),
        }));
        return res.json({ jsonrpc: '2.0', result: vals, id });
      }

      case 'aurora_sendTransaction':
      case 'sendTransaction': {
        const txObj = Array.isArray(params) ? params[0] : params;
        const submitted = engine.submitTransaction(txObj);
        return res.json({ jsonrpc: '2.0', result: submitted.hash, id });
      }

      case 'aurora_getTransactionStatus':
      case 'getTransactionStatus': {
        const txHash = Array.isArray(params) ? params[0] : params?.hash;
        const receipt = engine.receipts.get(txHash);
        const pending = engine.mempool.get(txHash);
        return res.json({
          jsonrpc: '2.0',
          result: receipt ? { status: 'finalized', receipt } : pending ? { status: 'pending' } : null,
          id,
        });
      }

      default:
        return res.json({
          jsonrpc: '2.0',
          error: { code: -32601, message: `Method '${method}' not found` },
          id,
        });
    }
  });

  // Server-Sent Events for real-time streaming
  app.get('/api/events', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    const unsubscribe = engine.subscribe((event) => {
      try {
        res.write(`data: ${JSON.stringify(event)}\n\n`);
      } catch (err) {
        console.error('SSE write error:', err);
      }
    });

    req.on('close', () => {
      unsubscribe();
    });
  });

  // Global error handler for API routes to always return JSON
  app.use('/api', (err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error('Express API Error:', err);
    res.status(500).json({ error: err?.message || 'Internal Server Error' });
  });

  // Vite middleware in dev / Static serving in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`🌌 AURORA L1 Full-Stack Node running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Aurora server:', err);
  process.exit(1);
});
