# 🚀 TrustNet Demo - ETHGlobal HackMoney 2026

Multi-chain payment routing system demonstrating integration with **4 bounties**:

- 🟡 **Yellow Network** - Instant off-chain settlements (<100ms)
- 🦄 **Uniswap v4** - Privacy-preserving swaps with ZK proofs
- 🌊 **Sui Blockchain** - Programmable Transaction Blocks (PTBs) for batch payroll
- 🌐 **ENS** - Multi-chain name resolution for payments

## 🎯 Quick Start

```bash
# Install dependencies
npm install
cd backend && npm install && cd ..
cd circuits && npm install && cd ..

# Set up environment
cp .env.example .env
# Add your Alchemy API key to .env

# Run the demo
npm run dev
```

**Open [http://localhost:3000](http://localhost:3000)** - auto-redirects to demo page

## 📋 Features

### Smart Transaction Routing
- **< $100** → Routes to **Yellow Network** (instant, <100ms)
- **Privacy Mode** → Routes to **Uniswap v4** (ZK privacy hook)
- **Batch Payments** → Routes to **Sui** (PTB batching)
- **ENS Integration** → Multi-chain address resolution

### Demo Interface
- Real-time routing decisions
- Gas estimates per protocol
- Transaction simulation
- Live stats dashboard

## 🏆 Bounties Explained

See [BOUNTIES.md](BOUNTIES.md) for detailed bounty requirements and [JUDGES_GUIDE.md](JUDGES_GUIDE.md) for quick verification.

## 📁 Project Structure

```
/backend       - TypeScript services & smart contracts
/contracts     - Sui Move contracts
/uniswap       - Uniswap v4 Solidity hooks
/circuits      - Circom ZK circuits
/src/app       - Next.js frontend & API routes
```

## 🛠️ Deployment (Optional)

To deploy contracts to testnets:

```bash
# Install Foundry
curl -L https://foundry.paradigm.xyz | bash
foundryup

# Install Sui CLI
cargo install --locked --git https://github.com/MystenLabs/sui.git --branch devnet sui

# Deploy all contracts
./deploy-all.sh
```

## 📚 Documentation

- [BOUNTIES.md](BOUNTIES.md) - Comprehensive bounty documentation
- [JUDGES_GUIDE.md](JUDGES_GUIDE.md) - Quick reference for judges
- [backend/README.md](backend/README.md) - Backend architecture
- [contracts/README.md](contracts/README.md) - Sui contracts guide
- [uniswap/README.md](uniswap/README.md) - Uniswap v4 hooks

---

Built for **ETHGlobal HackMoney 2026** 🌟
