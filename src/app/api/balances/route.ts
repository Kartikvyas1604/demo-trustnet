import { NextRequest, NextResponse } from 'next/server';
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { join } from 'path';

// File path for persistent storage
const BALANCES_FILE = join(process.cwd(), 'privacy-balances.json');

// Load balances from file
function loadBalances(): Record<string, string> {
  if (existsSync(BALANCES_FILE)) {
    try {
      const data = readFileSync(BALANCES_FILE, 'utf-8');
      return JSON.parse(data);
    } catch (error) {
      console.error('Failed to load balances:', error);
    }
  }
  
  // Default balances  
  return {
    'bob.svit.eth': '0',
    'carol.svit.eth': '0',
    'dave.svit.eth': '0',
    'alice.svit.eth': '0',
    'charlie.svit.eth': '0',
  };
}

// Save balances to file
function saveBalances(balances: Record<string, string>) {
  try {
    writeFileSync(BALANCES_FILE, JSON.stringify(balances, null, 2));
  } catch (error) {
    console.error('Failed to save balances:', error);
  }
}

// Load balances on startup
let privacyBalances: Record<string, string> = loadBalances();

// GET: Get all balances
export async function GET() {
  return NextResponse.json({
    success: true,
    balances: privacyBalances
  });
}

// POST: Update balance after transaction
export async function POST(request: NextRequest) {
  try {
    const { recipient, amount } = await request.json();

    if (!recipient || !amount) {
      return NextResponse.json(
        { success: false, error: 'Missing recipient or amount' },
        { status: 400 }
      );
    }

    const normalized = recipient.toLowerCase();
    
    // Convert to number and add
    const currentBalance = parseFloat(privacyBalances[normalized] || '0');
    const newBalance = currentBalance + parseFloat(amount);
    
    privacyBalances[normalized] = newBalance.toFixed(4);
    
    // Save to file
    saveBalances(privacyBalances);

    console.log(`💰 Updated ${recipient} balance: ${newBalance.toFixed(4)} ETH`);

    return NextResponse.json({
      success: true,
      recipient,
      newBalance: privacyBalances[normalized],
      balances: privacyBalances
    });
  } catch (error: any) {
    console.error('Balance update error:', error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

// DELETE: Reset all balances
export async function DELETE() {
  privacyBalances = {
    'bob.svit.eth': '0',
    'carol.svit.eth': '0',
    'dave.svit.eth': '0',
    'alice.svit.eth': '0',
    'charlie.svit.eth': '0',
  };
  
  saveBalances(privacyBalances);
  console.log('🔄 Reset all privacy balances');

  return NextResponse.json({
    success: true,
    balances: privacyBalances
  });
}
