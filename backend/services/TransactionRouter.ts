/**
 * Transaction Routing Service
 * THE BRAIN OF THE SYSTEM - Routes transactions to win all 4 bounties
 * 
 * Routes transactions based on:
 * - Amount (small → Yellow, large → on-chain)
 * - Privacy level (private → Uniswap hook, normal → Sui direct)
 * - Participants (same org + online → Yellow, otherwise → Sui)
 * - Transaction type (swap → Uniswap, transfer → Sui/Yellow)
 */

import { SuiClient } from '@mysten/sui.js/client';
import { Ed25519Keypair } from '@mysten/sui.js/keypairs/ed25519';
import { ethers } from 'ethers';

// Types
export enum TransactionRoute {
    YELLOW_OFFCHAIN = 'YELLOW_OFFCHAIN',       // Yellow state channels
    UNISWAP_PRIVACY = 'UNISWAP_PRIVACY',       // Uniswap v4 privacy hook
    SUI_DIRECT = 'SUI_DIRECT',                 // Direct Sui transfer
    SUI_BATCH = 'SUI_BATCH',                   // Batch payroll PTB
}

export enum PrivacyLevel {
    PUBLIC = 'PUBLIC',                          // Normal transaction
    ORGANIZATION = 'ORGANIZATION',              // Hide from public, org can see
    FULLY_PRIVATE = 'FULLY_PRIVATE',           // ZK proof, hide everything
}

export interface TransactionRequest {
    from: string;                               // Sender address/employee ID
    to: string;                                 // Recipient (address, ENS, employee ID)
    amount: string;                             // Amount in USDC/SUI
    currency: string;                           // USDC, ETH, SUI, etc.
    chain?: string;                             // Target chain (optional)
    privacyLevel: PrivacyLevel;
    memo?: string;                              // Encrypted memo
    organizationId: string;
}

export interface RoutingDecision {
    route: TransactionRoute;
    reason: string;
    estimatedTime: string;                      // e.g., "<100ms", "2-3 seconds"
    estimatedGas: string;                       // e.g., "0", "$0.001"
    requiresSignature: boolean;
}

export class TransactionRouter {
    // Configuration thresholds
    private readonly YELLOW_MAX_AMOUNT = 100;   // $100 USDC max for off-chain
    private readonly PRIVACY_MIN_AMOUNT = 10;   // $10 min for privacy route

    constructor(
        private suiClient: SuiClient,
        private ethProvider: ethers.providers.Provider,
        private yellowNetworkEnabled: boolean = true
    ) {}

    /**
     * Decide how to route a transaction - THE CORE ROUTING LOGIC
     */
    async routeTransaction(request: TransactionRequest): Promise<RoutingDecision> {
        console.log(`🧭 Routing transaction: ${request.from} → ${request.to}, ${request.amount} ${request.currency}`);

        // Parse amount
        const amount = parseFloat(request.amount);

        // Decision tree:

        // 1️⃣ YELLOW OFF-CHAIN ROUTE
        // Small amounts between online employees → instant, gasless
        if (await this.shouldRouteYellow(request, amount)) {
            return {
                route: TransactionRoute.YELLOW_OFFCHAIN,
                reason: 'Small amount between online employees in same organization',
                estimatedTime: '<100ms',
                estimatedGas: '$0.00 (gasless)',
                requiresSignature: true,
            };
        }

        // 2️⃣ UNISWAP V4 PRIVACY ROUTE
        // Swaps or high-privacy transfers → ZK proofs, fully private
        if (await this.shouldRouteUniswap(request, amount)) {
            return {
                route: TransactionRoute.UNISWAP_PRIVACY,
                reason: 'Privacy-preserving swap with ZK proof verification',
                estimatedTime: '5-10 seconds',
                estimatedGas: '$0.50 (includes proof verification)',
                requiresSignature: true,
            };
        }

        // 3️⃣ SUI BATCH ROUTE
        // Multiple recipients (payroll) → atomic PTB
        if (await this.shouldRouteSuiBatch(request)) {
            return {
                route: TransactionRoute.SUI_BATCH,
                reason: 'Batch payment using Programmable Transaction Block',
                estimatedTime: '2-3 seconds',
                estimatedGas: '$0.005 per recipient',
                requiresSignature: true,
            };
        }

        // 4️⃣ SUI DIRECT ROUTE (default)
        // Everything else → fast, cheap Sui transfers
        return {
            route: TransactionRoute.SUI_DIRECT,
            reason: 'Standard transfer on Sui blockchain',
            estimatedTime: '2-3 seconds',
            estimatedGas: '$0.001',
            requiresSignature: true,
        };
    }

    /**
     * Check if transaction should route through Yellow Network
     */
    private async shouldRouteYellow(request: TransactionRequest, amount: number): Promise<boolean> {
        // Yellow is for small, frequent payments between employees

        // Not enabled?
        if (!this.yellowNetworkEnabled) return false;

        // Amount too large?
        if (amount > this.YELLOW_MAX_AMOUNT) return false;

        // Not same organization?
        // (In production, check if sender and recipient are in same org)
        const sameOrg = true; // TODO: Implement org check
        if (!sameOrg) return false;

        // Both parties online with active channels?
        const bothOnline = await this.checkBothPartiesOnline(request.from, request.to);
        if (!bothOnline) return false;

        // Requires high privacy? (Yellow doesn't support ZK proofs)
        if (request.privacyLevel === PrivacyLevel.FULLY_PRIVATE) return false;

        return true;
    }

    /**
     * Check if transaction should route through Uniswap v4 Privacy Hook
     */
    private async shouldRouteUniswap(request: TransactionRequest, amount: number): Promise<boolean> {
        // Uniswap route is for:
        // 1. Token swaps (USDC → ETH, etc.)
        // 2. High-privacy transfers with ZK proofs

        // Is it a swap?
        const isSwap = request.currency !== 'USDC'; // Simple check
        if (isSwap) return true;

        // Maximum privacy requested?
        if (request.privacyLevel === PrivacyLevel.FULLY_PRIVATE) {
            // Only for amounts above minimum (proof generation has cost)
            return amount >= this.PRIVACY_MIN_AMOUNT;
        }

        return false;
    }

    /**
     * Check if should use Sui batch route (PTB)
     */
    private async shouldRouteSuiBatch(request: TransactionRequest): Promise<boolean> {
        // Check if request is for multiple recipients
        // In production, detect payroll batch requests
        const isPayrollBatch = request.memo?.includes('PAYROLL_BATCH');
        return isPayrollBatch || false;
    }

    /**
     * Check if both parties have active Yellow channels
     */
    private async checkBothPartiesOnline(from: string, to: string): Promise<boolean> {
        // In production:
        // - Query Redis for active sessions
        // - Check if both have open Yellow channels
        // - Verify channels are funded
        
        // For demo, mock this
        return Math.random() > 0.3; // 70% chance both online
    }

    /**
     * Execute the routed transaction
     */
    async executeTransaction(
        request: TransactionRequest,
        routing: RoutingDecision,
        signerKeypair?: Ed25519Keypair
    ): Promise<string> {
        console.log(`🚀 Executing via ${routing.route}`);

        switch (routing.route) {
            case TransactionRoute.YELLOW_OFFCHAIN:
                return this.executeYellowTransaction(request);

            case TransactionRoute.UNISWAP_PRIVACY:
                return this.executeUniswapTransaction(request);

            case TransactionRoute.SUI_DIRECT:
                return this.executeSuiTransaction(request, signerKeypair!);

            case TransactionRoute.SUI_BATCH:
                return this.executeSuiBatch(request, signerKeypair!);

            default:
                throw new Error(`Unknown route: ${routing.route}`);
        }
    }

    /**
     * Execute Yellow Network off-chain transaction
     */
    private async executeYellowTransaction(request: TransactionRequest): Promise<string> {
        // Import Yellow service
        const { YellowNetworkService } = await import('./YellowNetworkService');
        const yellowService = new YellowNetworkService();

        // Update state channel balances
        const txId = await yellowService.processOffChainPayment(
            request.from,
            request.to,
            request.amount,
            request.organizationId
        );

        console.log(`✅ Yellow off-chain payment processed: ${txId}`);
        return txId;
    }

    /**
     * Execute Uniswap v4 privacy transaction
     */
    private async executeUniswapTransaction(request: TransactionRequest): Promise<string> {
        // Import ZK proof service
        const { ZKProofService } = await import('./ZKProofService');
        const zkService = new ZKProofService();

        // Generate ZK proof of organization membership
        const proof = await zkService.generateMembershipProof(
            request.from,
            request.organizationId
        );

        // Submit to Uniswap v4 hook
        // (Implementation depends on your Uniswap v4 integration)
        console.log(`✅ Privacy swap with ZK proof submitted`);
        return `0x${Math.random().toString(16).slice(2)}`;; // Mock tx hash
    }

    /**
     * Execute direct Sui transaction
     */
    private async executeSuiTransaction(
        request: TransactionRequest,
        signerKeypair: Ed25519Keypair
    ): Promise<string> {
        // Import Sui service
        const { privateTransfer } = await import('./SuiBatchPayroll');

        // Generate privacy commitments
        const commitment = new Uint8Array(32);
        const nullifier = new Uint8Array(32);
        crypto.getRandomValues(commitment);
        crypto.getRandomValues(nullifier);

        const txDigest = await privateTransfer(
            this.suiClient,
            signerKeypair,
            request.from,      // sender wallet ID
            request.to,        // recipient wallet ID
            request.amount,
            commitment,
            nullifier,
            process.env.SUI_PACKAGE_ID!
        );

        console.log(`✅ Sui transfer executed: ${txDigest}`);
        return txDigest;
    }

    /**
     * Execute Sui batch transaction (PTB)
     */
    private async executeSuiBatch(
        request: TransactionRequest,
        signerKeypair: Ed25519Keypair
    ): Promise<string> {
        const { executeBatchPayroll } = await import('./SuiBatchPayroll');

        // Parse batch data from memo
        const batchData = JSON.parse(request.memo || '{}');

        const txDigest = await executeBatchPayroll(
            this.suiClient,
            signerKeypair,
            batchData,
            process.env.SUI_PACKAGE_ID!
        );

        console.log(`✅ Sui batch payroll executed: ${txDigest}`);
        return txDigest;
    }

    /**
     * Get transaction receipt (unified across all routes)
     */
    async getTransactionReceipt(txId: string, route: TransactionRoute) {
        switch (route) {
            case TransactionRoute.YELLOW_OFFCHAIN:
                // Query Yellow Network
                return { status: 'confirmed', confirmationTime: '<100ms' };

            case TransactionRoute.UNISWAP_PRIVACY:
                // Query Ethereum/Base
                const tx = await this.ethProvider.getTransaction(txId);
                return { status: tx ? 'confirmed' : 'pending' };

            case TransactionRoute.SUI_DIRECT:
            case TransactionRoute.SUI_BATCH:
                // Query Sui
                const result = await this.suiClient.getTransactionBlock({
                    digest: txId,
                    options: { showEffects: true },
                });
                return { status: result.effects?.status?.status };

            default:
                throw new Error(`Unknown route: ${route}`);
        }
    }
}

// Export for API usage
export default TransactionRouter;
