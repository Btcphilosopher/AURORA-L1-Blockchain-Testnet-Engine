# AURORA Node Operator & Validator Handbook

## Hardware Specifications

### Recommended Validator Node Specs
- **CPU**: 16 physical cores / 32 threads @ 3.5 GHz+ (AVX2/AVX-512 support)
- **RAM**: 64 GB DDR5 ECC
- **Storage**: 2 TB NVMe PCIe 4.0 SSD ($> 500,000$ IOPS)
- **Network**: 1 Gbps symmetric fiber connection with low jitter

---

## Validator Setup Workflow

1. **Initialize Identity Keypair**:
   ```bash
   aurora keygen --output /etc/aurora/validator_key.json
   ```

2. **Configure Node Settings** (`/etc/aurora/validator.toml`):
   ```toml
   [node]
   chain_id = "aurora-devnet"
   moniker = "aurora-validator-01"
   listen_addr = "0.0.0.0:9000"
   rpc_addr = "0.0.0.0:8545"
   data_dir = "/var/lib/aurora/data"

   [consensus]
   min_stake_aura = 50000
   commission_rate_bps = 500 # 5.00%
   vote_timeout_ms = 350
   ```

3. **Bond Initial Stake**:
   ```bash
   aurora validator register \
     --pubkey $(aurora keygen pubkey --keypair /etc/aurora/validator_key.json) \
     --stake 50000 \
     --commission 5.0 \
     --keypair /root/.aurora/funder.json
   ```

4. **Start Systemd Service**:
   ```bash
   systemctl enable --now aurora-validator
   ```
