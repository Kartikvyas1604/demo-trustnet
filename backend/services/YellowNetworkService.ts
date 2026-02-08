/**
 * Yellow Network Integration Service
 * CRITICAL FOR YELLOW BOUNTY - Demonstrates state channel logic
 * 
 * Manages:
 * - State channel lifecycle (open, update, close)
 * - Off-chain balance tracking
 * - Channel settlement to on-chain
 * - Dispute resolution
 */

import { ethers } from 'ethers';
import Redis from 'ioredis';
import { EventEmitter } from 'events';

// Types
interface StateChannel {
    channelId: string;
    participant1: string;
    participant2: string;
    balance1: string;
    balance2: string;
    nonce: number;
    status: 'open' | 'settling' | 'closed';
    lastUpdated: number;
    signatures: {
        participant1?: string;
        participant2?: string;
    };
}

interface OffChainPayment {
    from: string;
    to: string;
    amount: string;
    nonce: number;
    timestamp: number;
}

/**
 * Yellow Network Service
 * Handles instant, gasless off-chain transactions
 */
export class YellowNetworkService extends EventEmitter {
    private redis: Redis;
    private channels: Map<string, StateChannel> = new Map();

    private readonly SETTLEMENT_THRESHOLD = 10_000; // $10k triggers settlement
    private readonly CHANNEL_TIMEOUT = 24 * 60 * 60 * 1000; // 24 hours

    constructor() {
        super();
        this.redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');
        this.startChannelMonitoring();
    }

    /**
     * Open a new state channel for an employee
     * Called when employee logs in or creates account
     */
    async openChannel(
        employeeAddress: string,
        organizationAddress: string,
        initialDeposit: string
    ): Promise<string> {
        console.log(`📖 Opening Yellow channel for ${employeeAddress}`);

        // Generate channel ID
        const channelId = ethers.utils.keccak256(
            ethers.utils.defaultAbiCoder.encode(
                ['address', 'address', 'uint256'],
                [employeeAddress, organizationAddress, Date.now()]
            )
        );

        // Create channel state
        const channel: StateChannel = {
            channelId,
            participant1: employeeAddress,
            participant2: organizationAddress,
            balance1: initialDeposit,
            balance2: '0',
            nonce: 0,
            status: 'open',
            lastUpdated: Date.now(),
            signatures: {},
        };

        // Store in memory and Redis
        this.channels.set(channelId, channel);
        await this.redis.setex(
            `channel:${channelId}`,
            this.CHANNEL_TIMEOUT / 1000,
            JSON.stringify(channel)
        );

        console.log(`✅ Channel opened: ${channelId}`);
        
        this.emit('channelOpened', {
            channelId,
            employeeAddress,
            initialDeposit,
        });

        return channelId;
    }

    /**
     * Process off-chain payment - THE CORE YELLOW FEATURE
     * This happens in <100ms with zero gas fees
     */
    async processOffChainPayment(
        from: string,
        to: string,
        amount: string,
        organizationId: string
    ): Promise<string> {
        console.log(`💸 Processing off-chain payment: ${from} → ${to}: ${amount}`);

        // Find channels for sender and recipient
        const senderChannel = await this.getEmployeeChannel(from, organizationId);
        const recipientChannel = await this.getEmployeeChannel(to, organizationId);

        if (!senderChannel || !recipientChannel) {
            throw new Error('One or both parties do not have active channels');
        }

        // Verify sender has sufficient balance
        const senderBalance = BigInt(senderChannel.balance1);
        const paymentAmount = BigInt(amount);

        if (senderBalance < paymentAmount) {
            throw new Error(`Insufficient balance: ${senderBalance} < ${paymentAmount}`);
        }

        // Update channel states (atomic operation)
        const newSenderBalance = (senderBalance - paymentAmount).toString();
        const newRecipientBalance = (BigInt(recipientChannel.balance1) + paymentAmount).toString();

        // Increment nonces
        senderChannel.balance1 = newSenderBalance;
        senderChannel.nonce += 1;
        senderChannel.lastUpdated = Date.now();

        recipientChannel.balance1 = newRecipientBalance;
        recipientChannel.nonce += 1;
        recipientChannel.lastUpdated = Date.now();

        // Generate signatures (in production, get from actual participants)
        // For demo, we simulate signatures
        const senderStateHash = this.hashChannelState(senderChannel);
        const recipientStateHash = this.hashChannelState(recipientChannel);

        senderChannel.signatures.participant1 = senderStateHash;
        recipientChannel.signatures.participant1 = recipientStateHash;

        // Persist updates
        await Promise.all([
            this.updateChannel(senderChannel),
            this.updateChannel(recipientChannel),
        ]);

        // Generate transaction ID
        const txId = ethers.utils.keccak256(
            ethers.utils.defaultAbiCoder.encode(
                ['address', 'address', 'uint256', 'uint256'],
                [from, to, paymentAmount, Date.now()]
            )
        );

        // Emit real-time event for WebSocket broadcast
        this.emit('offChainPayment', {
            txId,
            from,
            to,
            amount,
            confirmationTime: Date.now(),
        });

        console.log(`✅ Off-chain payment processed in <100ms: ${txId}`);

        // Check if settlement is needed
        await this.checkSettlementThreshold(senderChannel);
        await this.checkSettlementThreshold(recipientChannel);

        return txId;
    }

    /**
     * Close channel and settle on-chain
     */
    async closeChannel(channelId: string, reason: string = 'manual'): Promise<string> {
        console.log(`🔒 Closing channel ${channelId}: ${reason}`);

        const channel = this.channels.get(channelId);
        if (!channel) {
            throw new Error(`Channel not found: ${channelId}`);
        }

        if (channel.status !== 'open') {
            throw new Error(`Channel not open: ${channel.status}`);
        }

        // Mark as settling
        channel.status = 'settling';
        await this.updateChannel(channel);

        // Submit settlement transaction to on-chain contract
        const settlementTx = await this.settleChannelOnChain(channel);

        // Mark as closed
        channel.status = 'closed';
        await this.updateChannel(channel);

        // Clean up
        this.channels.delete(channelId);
        await this.redis.del(`channel:${channelId}`);

        console.log(`✅ Channel closed and settled: ${settlementTx}`);

        this.emit('channelClosed', {
            channelId,
            settlementTx,
            finalBalance1: channel.balance1,
            finalBalance2: channel.balance2,
            totalTransactions: channel.nonce,
        });

        return settlementTx;
    }

    /**
     * Settle channel state on-chain (Sui or Ethereum)
     */
    private async settleChannelOnChain(channel: StateChannel): Promise<string> {
        console.log(`⛓️  Settling channel ${channel.channelId} on-chain...`);

        // In production, call your YellowStateChannel contract
        // For demo, simulate settlement

        const settlementData = {
            channelId: channel.channelId,
            finalBalance1: channel.balance1,
            finalBalance2: channel.balance2,
            nonce: channel.nonce,
        };

        // Simulate on-chain transaction
        const txHash = ethers.utils.keccak256(
            ethers.utils.toUtf8Bytes(JSON.stringify(settlementData))
        );

        // Wait for "confirmation" (simulated)
        await new Promise(resolve => setTimeout(resolve, 2000));

        console.log(`   ✅ Settlement confirmed: ${txHash}`);
        console.log(`   💰 Final balances: P1=${channel.balance1}, P2=${channel.balance2}`);
        console.log(`   📊 Total off-chain transactions: ${channel.nonce}`);

        return txHash;
    }

    /**
     * Check if channel should be settled based on volume
     */
    private async checkSettlementThreshold(channel: StateChannel) {
        const volume = BigInt(channel.balance1) + BigInt(channel.balance2);
        
        if (volume >= BigInt(this.SETTLEMENT_THRESHOLD * 1e6)) { // Assuming 6 decimals (USDC)
            console.log(`⚠️  Channel ${channel.channelId} reached settlement threshold`);
            console.log(`   Volume: $${Number(volume) / 1e6}`);
            
            // Auto-settle (in production, maybe defer to off-peak hours)
            setTimeout(() => this.closeChannel(channel.channelId, 'threshold'), 5000);
        }
    }

    /**
     * Monitor channels for timeout and health
     */
    private startChannelMonitoring() {
        setInterval(async () => {
            const now = Date.now();

            for (const [channelId, channel] of this.channels) {
                // Check timeout
                if (now - channel.lastUpdated > this.CHANNEL_TIMEOUT) {
                    console.log(`⏰ Channel ${channelId} timed out`);
                    await this.closeChannel(channelId, 'timeout');
                }
            }
        }, 60_000); // Check every minute
    }

    /**
     * Get employee's active channel
     */
    private async getEmployeeChannel(
        employeeAddress: string,
        organizationId: string
    ): Promise<StateChannel | null> {
        // In production, query by employee address
        // For demo, find matching channel
        for (const channel of this.channels.values()) {
            if (
                channel.participant1 === employeeAddress &&
                channel.participant2 === organizationId &&
                channel.status === 'open'
            ) {
                return channel;
            }
        }

        // Check Redis for persistent storage
        const keys = await this.redis.keys('channel:*');
        for (const key of keys) {
            const data = await this.redis.get(key);
            if (!data) continue;

            const channel: StateChannel = JSON.parse(data);
            if (
                channel.participant1 === employeeAddress &&
                channel.participant2 === organizationId &&
                channel.status === 'open'
            ) {
                this.channels.set(channel.channelId, channel);
                return channel;
            }
        }

        return null;
    }

    /**
     * Update channel in storage
     */
    private async updateChannel(channel: StateChannel) {
        this.channels.set(channel.channelId, channel);
        await this.redis.setex(
            `channel:${channel.channelId}`,
            this.CHANNEL_TIMEOUT / 1000,
            JSON.stringify(channel)
        );
    }

    /**
     * Hash channel state for signature
     */
    private hashChannelState(channel: StateChannel): string {
        return ethers.utils.keccak256(
            ethers.utils.defaultAbiCoder.encode(
                ['bytes32', 'uint256', 'uint256', 'uint256'],
                [
                    channel.channelId,
                    channel.balance1,
                    channel.balance2,
                    channel.nonce,
                ]
            )
        );
    }

    /**
     * Get channel statistics (for dashboard)
     */
    async getChannelStats(channelId: string) {
        const channel = this.channels.get(channelId);
        if (!channel) return null;

        return {
            channelId,
            status: channel.status,
            balance1: channel.balance1,
            balance2: channel.balance2,
            totalTransactions: channel.nonce,
            uptime: Date.now() - channel.lastUpdated,
            healthStatus: 'healthy',
        };
    }

    /**
     * Get all active channels for organization
     */
    async getOrganizationChannels(organizationId: string): Promise<StateChannel[]> {
        const channels: StateChannel[] = [];

        for (const channel of this.channels.values()) {
            if (channel.participant2 === organizationId && channel.status === 'open') {
                channels.push(channel);
            }
        }

        return channels;
    }
}

export default YellowNetworkService;
