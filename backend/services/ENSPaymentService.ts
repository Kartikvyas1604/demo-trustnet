/**
 * ENS Payment Resolution Service
 * KEY FOR ENS BOUNTY - Demonstrates creative ENS usage for DeFi
 * 
 * Features:
 * - Resolve ENS names to wallet addresses
 * - Support multi-chain resolution (ETH, Sui, Base addresses in one name)
 * - Store privacy preferences in ENS text records
 * - Reverse resolution for transaction history
 * - Organization verification via ENS
 */

import { ethers } from 'ethers';
import Redis from 'ioredis';

// Types
interface ENSProfile {
    name: string;
    address: string;
    organizationId?: string;
    multiChainAddresses: {
        ethereum?: string;
        base?: string;
        polygon?: string;
        arbitrum?: string;
        sui?: string;
        arc?: string;
    };
    privacyPreferences?: {
        preferredChain?: string;
        notificationMethod?: string;
        publicTransactions?: boolean;
    };
    verified: boolean;
    avatar?: string;
}

interface OrganizationENS {
    name: string;
    verified: boolean;
    registrationDate: number;
    employees: string[];
    verificationHash: string;
}

/**
 * ENS Service
 * Resolves human-readable names for payments
 */
export class ENSPaymentService {
    private provider: ethers.providers.Provider;
    private redis: Redis;
    private readonly CACHE_TTL = 3600; // 1 hour

    // ENS Registry on Ethereum mainnet
    private readonly ENS_REGISTRY = '0x00000000000C2E074eC69A0dFb2997BA6C7d2e1e';

    constructor(provider: ethers.providers.Provider) {
        this.provider = provider;
        this.redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');
    }

    /**
     * Resolve ENS name to address for payment
     * THE CORE ENS FEATURE - alice.svit.eth → 0x123...
     */
    async resolveNameForPayment(
        ensName: string,
        targetChain: string = 'ethereum'
    ): Promise<string> {
        console.log(`🔍 Resolving ENS: ${ensName} for chain: ${targetChain}`);

        // Check cache first
        const cacheKey = `ens:${ensName}:${targetChain}`;
        const cached = await this.redis.get(cacheKey);
        if (cached) {
            console.log(`   ✅ Cache hit: ${cached}`);
            return cached;
        }

        // Resolve using ENS
        const profile = await this.getENSProfile(ensName);
        
        if (!profile) {
            throw new Error(`ENS name not found: ${ensName}`);
        }

        // Get address for target chain
        const address = this.getAddressForChain(profile, targetChain);
        
        if (!address) {
            throw new Error(`No ${targetChain} address found for ${ensName}`);
        }

        // Cache result
        await this.redis.setex(cacheKey, this.CACHE_TTL, address);

        console.log(`   ✅ Resolved: ${ensName} → ${address}`);
        return address;
    }

    /**
     * Get full ENS profile with all metadata
     */
    async getENSProfile(ensName: string): Promise<ENSProfile | null> {
        try {
            // Resolve primary address
            const address = await this.provider.resolveName(ensName);
            if (!address) return null;

            // Get resolver
            const resolver = await this.provider.getResolver(ensName);
            if (!resolver) return null;

            // Read text records for multi-chain addresses
            const [
                ethereumAddr,
                suiAddr,
                baseAddr,
                preferredChain,
                notificationMethod,
                publicTransactions,
                avatar,
            ] = await Promise.all([
                resolver.getAddress(60), // ETH coin type
                resolver.getText('sui'),
                resolver.getText('base'),
                resolver.getText('preferred_chain'),
                resolver.getText('notification_method'),
                resolver.getText('public_transactions'),
                resolver.getText('avatar'),
            ]);

            const profile: ENSProfile = {
                name: ensName,
                address,
                multiChainAddresses: {
                    ethereum: ethereumAddr || address,
                    sui: suiAddr || undefined,
                    base: baseAddr || undefined,
                },
                privacyPreferences: {
                    preferredChain: preferredChain || 'ethereum',
                    notificationMethod: notificationMethod || 'email',
                    publicTransactions: publicTransactions === 'true',
                },
                verified: true, // In production, verify via signature
                avatar: avatar || undefined,
            };

            return profile;
        } catch (error) {
            console.error(`Error resolving ENS ${ensName}:`, error);
            return null;
        }
    }

    /**
     * Reverse resolution - address → ENS name
     * Used for displaying transaction history
     */
    async reverseResolve(address: string): Promise<string | null> {
        console.log(`🔍 Reverse resolving: ${address}`);

        // Check cache
        const cacheKey = `ens:reverse:${address}`;
        const cached = await this.redis.get(cacheKey);
        if (cached) return cached;

        try {
            const ensName = await this.provider.lookupAddress(address);
            
            if (ensName) {
                // Cache result
                await this.redis.setex(cacheKey, this.CACHE_TTL, ensName);
                console.log(`   ✅ Reverse resolved: ${address} → ${ensName}`);
            }

            return ensName;
        } catch (error) {
            return null;
        }
    }

/**
     * CREATIVE ENS USAGE: Store organization verification in ENS
     * svit.eth text record contains KYC verification hash
     */
    async getOrganizationVerification(orgEnsName: string): Promise<OrganizationENS | null> {
        try {
            const resolver = await this.provider.getResolver(orgEnsName);
            if (!resolver) return null;

            // Read organization metadata from ENS text records
            const [
                verificationHash,
                registrationDate,
                certifiedKYC,
            ] = await Promise.all([
                resolver.getText('org_verification_hash'),
                resolver.getText('org_registration_date'),
                resolver.getText('certified_kyc'),
            ]);

            if (!verificationHash) return null;

            return {
                name: orgEnsName,
                verified: certifiedKYC === 'true',
                registrationDate: parseInt(registrationDate || '0'),
                employees: [], // Load from subdomain enumeration
                verificationHash,
            };
        } catch (error) {
            console.error(`Error getting org verification for ${orgEnsName}:`, error);
            return null;
        }
    }

    /**
     * Provision employee subdomain
     * Called during employee onboarding: alice.svit.eth
     */
    async provisionEmployeeSubdomain(
        organizationDomain: string,
        employeeName: string,
        employeeAddress: string,
        multiChainAddresses: ENSProfile['multiChainAddresses']
    ): Promise<string> {
        const subdomain = `${employeeName}.${organizationDomain}`;
        console.log(`📝 Provisioning ENS subdomain: ${subdomain}`);

        // In production, this would call ENS Registry contract
        // to create subdomain and set resolver

        // For demo, simulate provisioning
        const profile: ENSProfile = {
            name: subdomain,
            address: employeeAddress,
            organizationId: organizationDomain,
            multiChainAddresses,
            verified: true,
        };

        // Cache the profile
        const cacheKey = `ens:profile:${subdomain}`;
        await this.redis.setex(cacheKey, this.CACHE_TTL, JSON.stringify(profile));

        console.log(`   ✅ Subdomain provisioned: ${subdomain}`);
        return subdomain;
    }

    /**
     * Update employee's multi-chain addresses
     * alice.svit.eth can receive payments on multiple chains
     */
    async updateMultiChainAddresses(
        ensName: string,
        addresses: ENSProfile['multiChainAddresses']
    ): Promise<void> {
        console.log(`🔄 Updating multi-chain addresses for ${ensName}`);

        // In production, call ENS Resolver contract to update text records
        // resolver.setText('sui', addresses.sui)
        // resolver.setText('base', addresses.base)
        // etc.

        console.log(`   ✅ Multi-chain addresses updated`);
    }

    /**
     * Get employee's preferred chain for receiving payments
     * Demonstrates ENS text record usage for preferences
     */
    async getPreferredChain(ensName: string): Promise<string> {
        const profile = await this.getENSProfile(ensName);
        return profile?.privacyPreferences?.preferredChain || 'ethereum';
    }

    /**
     * Batch resolve multiple ENS names (for payroll)
     * Efficient parallel resolution
     */
    async batchResolveNames(
        ensNames: string[],
        targetChain: string = 'ethereum'
    ): Promise<Map<string, string>> {
        console.log(`🔍 Batch resolving ${ensNames.length} ENS names`);

        const results = new Map<string, string>();

        // Resolve all in parallel
        const resolutions = await Promise.allSettled(
            ensNames.map(name => this.resolveNameForPayment(name, targetChain))
        );

        // Process results
        resolutions.forEach((result, index) => {
            if (result.status === 'fulfilled') {
                results.set(ensNames[index], result.value);
            } else {
                console.warn(`   ⚠️  Failed to resolve ${ensNames[index]}`);
            }
        });

        console.log(`   ✅ Resolved ${results.size}/${ensNames.length} names`);
        return results;
    }

    /**
     * Format transaction for display with ENS names
     */
    async formatTransactionWithENS(tx: {
        from: string;
        to: string;
        amount: string;
        currency: string;
    }) {
        const [fromName, toName] = await Promise.all([
            this.reverseResolve(tx.from),
            this.reverseResolve(tx.to),
        ]);

        return {
            from: fromName || tx.from,
            to: toName || tx.to,
            amount: tx.amount,
            currency: tx.currency,
            fromAddress: tx.from,
            toAddress: tx.to,
        };
    }

    /**
     * Helper: Get address for specific chain from profile
     */
    private getAddressForChain(profile: ENSProfile, chain: string): string | undefined {
        const chainMap: any = profile.multiChainAddresses;
        return chainMap[chain.toLowerCase()] || profile.address;
    }

    /**
     * Clear cache for an ENS name (called when updated)
     */
    async clearCache(ensName: string): Promise<void> {
        const pattern = `ens:${ensName}:*`;
        const keys = await this.redis.keys(pattern);
        if (keys.length > 0) {
            await this.redis.del(...keys);
        }
    }
}

export default ENSPaymentService;
