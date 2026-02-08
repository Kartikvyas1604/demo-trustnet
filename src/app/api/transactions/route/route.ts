/**
 * Transaction API Routes
 * Backend endpoints for demo frontend
 */

import { NextRequest, NextResponse } from 'next/server';

/**
 * POST /api/transactions/route
 * Get routing decision for a transaction
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { from, to, amount, currency = 'USD', privacyLevel, organizationId } = body;

    // Simple routing logic for demo
    const numericAmount = parseFloat(amount) || 0;
    
    let protocol = 'sui';
    let reason = 'Default batch payment via Sui PTB';
    let gasEstimate = '0.001 SUI';
    
    // Routing decision logic
    if (numericAmount < 100 && !privacyLevel) {
      protocol = 'yellow';
      reason = 'Small payment routed to Yellow Network for instant settlement';
      gasEstimate = '< $0.01';
    } else if (privacyLevel === 'high' || privacyLevel === 'medium') {
      protocol = 'uniswap';
      reason = 'Privacy-enabled swap via Uniswap v4 hook with ZK proof';
      gasEstimate = '0.005 ETH';
    } else if (numericAmount >= 1000) {
      protocol = 'sui';
      reason = 'Large payment or batch payroll via Sui Programmable Transaction Block';
      gasEstimate = '0.001 SUI';
    }

    const routing = {
      route: protocol.toUpperCase(), // Backend expects "route" field
      protocol,
      reason,
      estimatedGas: gasEstimate,
      estimatedTime: protocol === 'yellow' ? '< 100ms' : protocol === 'uniswap' ? '~12s' : '~2s',
      requiresZKProof: protocol === 'uniswap',
      requiresStateChannel: protocol === 'yellow',
      supportsBatching: protocol === 'sui',
      details: {
        from,
        to,
        amount: `${amount} ${currency}`,
        privacy: privacyLevel || 'none',
      }
    };

    return NextResponse.json(routing);
  } catch (error: any) {
    console.error('Error routing transaction:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to route transaction' },
      { status: 500 }
    );
  }
}
