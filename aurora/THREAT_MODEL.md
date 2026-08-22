# AURORA Formal Threat Model & Attack Vectors

| Attack Vector | Assumption / Condition | Protocol Mitigation & Resilience |
|---|---|---|
| **< 33% Byzantine Stake** | Adversary controls $< \frac{1}{3}$ total active stake | Consensus remains live and fully safe. Byzantine nodes cannot stall finality or produce valid conflicting commits. |
| **33% - 50% Byzantine Stake** | Adversary controls $\ge \frac{1}{3}$ active stake | Safety is preserved (no conflicting finality). Adversary can stall liveness by withholding votes. Inactivity leak slashes non-voting stake over time until honest stake exceeds $\frac{2}{3}$. |
| **> 50% Byzantine Stake** | Adversary controls $> \frac{1}{2}$ active stake | Adversary cannot forge cryptographic user signatures or falsify state transitions (Merkle validation fails closed on full nodes). Slashing evidence allows honest nodes to fork and purge malicious stake. |
| **Equivocation / Double Vote** | Validator signs two votes at same height | Cryptographic evidence submitted by any peer results in automatic 50% slashing and validator ejection. |
| **Long-Range Attack** | Compromised historical validator keys | Weak subjectivity checkpoints required for syncing nodes beyond unbonding period ($T_{\text{unbond}} = 14 \text{ epochs}$). |
| **Transaction Front-Running / MEV** | Leader re-orders mempool transactions | Leader schedule deterministic; parallel scheduler dependency batching enforces deterministic execution order based on slot clock ticks. |
| **Resource Exhaustion / DoS** | Malicious burst of complex transactions | Gas metering + compute unit limits per block + upfront fee deduction before instruction evaluation. |
