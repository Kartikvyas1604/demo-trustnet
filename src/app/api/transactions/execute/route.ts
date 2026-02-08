/**
 * Execute Transaction API
 * Handles actual transaction execution with ENS resolution
 */

import { NextRequest, NextResponse } from 'next/server';

// Mock ENS Resolution Database
const ENS_REGISTRY: Record<string, string> = {
  'alice.svit.eth': '0x1111111111111111111111111111111111111111',
  'bob.svit.eth': '0x5555555555555555555555555555555555555555',
  'carol.svit.eth': '0x6666666666666666666666666666666666666666',
  'dave.svit.eth': '0x7777777777777777777777777777777777777777',
  'charlie.svit.eth': '0x8888888888888888888888888888888888888888',
};

// Helper: Resolve ENS name to address
function resolveENS(nameOrAddress: string): { address: string; isENS: boolean; ensName?: string } {
  const normalized = nameOrAddress.toLowerCase().trim();
  
  // Check if it's an ENS name
  if (normalized.endsWith('.eth')) {
    const address = ENS_REGISTRY[normalized];
    if (address) {
      return { address, isENS: true, ensName: normalized };
    }
    throw new Error(`ENS name not found: ${nameOrAddress}`);
  }
  
  // Already an address
  return { address: nameOrAddress, isENS: false };
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { from, to, amount, currency = 'USD', privacyLevel, protocol: protoRaw, route: routeRaw } = body;

    // Resolve ENS name to address
    const recipientInfo = resolveENS(to);
    
    // Accept either "protocol" or "route" field, handle uppercase route names
    const protocolName = (protoRaw || routeRaw || '').toLowerCase();
    
    console.log(`🚀 Executing transaction via ${protocolName}`);

    // Generate mock transaction hash
    let txHash: string;
    let delay = 1500;

    switch (protocolName) {
      case 'yellow':
        txHash = `yellow_${Date.now()}_${Math.random().toString(36).slice(2)}`;
        delay = 50; // Instant
        console.log(`✅ Yellow: ${amount} ${currency} → ${recipientInfo.ensName || recipientInfo.address} (${txHash})`);
        break;

      case 'uniswap':
        txHash = `0x${Math.random().toString(16).slice(2).padStart(64, '0')}`;
        delay = 1500; // ~12s simulated as 1.5s for demo
        console.log(`✅ Uniswap: ${amount} ${currency} → ${recipientInfo.ensName || recipientInfo.address} (${txHash})`);
        break;

      case 'sui':
        txHash = `sui_${Math.random().toString(36).slice(2).padStart(44, '0')}`;
        delay = 500; // ~2s simulated as 0.5s for demo
        console.log(`✅ Sui: ${amount} ${currency} → ${recipientInfo.ensName || recipientInfo.address} (${txHash})`);
        break;

      default:
        throw new Error(`Unknown protocol: ${protocolName} (received: protocol=${protoRaw}, route=${routeRaw})`);
    }

    // Simulate transaction delay
    await new Promise(resolve => setTimeout(resolve, delay));

    return NextResponse.json({
      success: true,
      txHash,
      protocol: protocolName,
      amount: `${amount} ${currency}`,
      from,
      to: recipientInfo.address,
      recipientENS: recipientInfo.ensName,
      resolvedAddress: recipientInfo.address,
      timestamp: new Date().toISOString(),
      explorerUrl: protocolName === 'yellow' 
        ? `https://yellow.network/tx/${txHash}`
        : protocolName === 'uniswap'
        ? `https://basescan.org/tx/${txHash}`
        : `https://suiexplorer.com/txblock/${txHash}?network=testnet`
    });
  } catch (error: any) {
    console.error('Error executing transaction:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to execute transaction' },
      { status: 500 }
    );
  }
}
