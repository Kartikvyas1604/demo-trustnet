import { NextRequest, NextResponse } from 'next/server';
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { join } from 'path';

// File path for persistent storage
const REGISTRY_FILE = join(process.cwd(), 'ens-registry.json');

// Load registry from file or initialize
function loadRegistry(): Record<string, string> {
  if (existsSync(REGISTRY_FILE)) {
    try {
      const data = readFileSync(REGISTRY_FILE, 'utf-8');
      return JSON.parse(data);
    } catch (error) {
      console.error('Failed to load registry:', error);
    }
  }
  
  // Default empty registry
  return {
    'alice.svit.eth': '',
    'bob.svit.eth': '',
    'carol.svit.eth': '',
    'dave.svit.eth': '',
    'charlie.svit.eth': '',
  };
}

// Save registry to file
function saveRegistry(registry: Record<string, string>) {
  try {
    writeFileSync(REGISTRY_FILE, JSON.stringify(registry, null, 2));
  } catch (error) {
    console.error('Failed to save registry:', error);
  }
}

// Load registry on startup (persists across server restarts!)
let ensRegistry: Record<string, string> = loadRegistry();
console.log('📥 Loaded ENS registry from file:', ensRegistry);

// GET: Get all ENS bindings
export async function GET() {
  return NextResponse.json({
    success: true,
    registry: ensRegistry
  });
}

// POST: Register ENS name to wallet address
export async function POST(request: NextRequest) {
  try {
    const { ensName, walletAddress } = await request.json();

    if (!ensName || !walletAddress) {
      return NextResponse.json(
        { success: false, error: 'Missing ensName or walletAddress' },
        { status: 400 }
      );
    }

    // Validate ENS name
    if (!ensName.endsWith('.eth')) {
      return NextResponse.json(
        { success: false, error: 'Invalid ENS name' },
        { status: 400 }
      );
    }

    // Validate wallet address
    if (!walletAddress.startsWith('0x') || walletAddress.length !== 42) {
      return NextResponse.json(
        { success: false, error: 'Invalid wallet address' },
        { status: 400 }
      );
    }

    // Register the binding
    ensRegistry[ensName.toLowerCase()] = walletAddress.toLowerCase();
    
    // Save to file (persists across server restarts)
    saveRegistry(ensRegistry);

    console.log(`✅ Registered ${ensName} → ${walletAddress}`);

    return NextResponse.json({
      success: true,
      ensName,
      walletAddress,
      registry: ensRegistry
    });
  } catch (error: any) {
    console.error('ENS registration error:', error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

// DELETE: Reset all bindings
export async function DELETE() {
  ensRegistry = {
    'alice.svit.eth': '',
    'bob.svit.eth': '',
    'carol.svit.eth': '',
    'dave.svit.eth': '',
    'charlie.svit.eth': '',
  };
  
  // Save to file
  saveRegistry(ensRegistry);

  console.log('🔄 Reset all ENS bindings');

  return NextResponse.json({
    success: true,
    message: 'All ENS bindings reset'
  });
}
