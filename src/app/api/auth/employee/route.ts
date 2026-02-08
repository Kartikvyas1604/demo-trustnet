/**
 * Employee Authentication API
 * Validates auth keys and creates sessions
 */

import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';

// Mock database (in production, use Prisma)
const AUTH_KEYS = {
  'SVIT-A1B2-C3D4-E5F6': {
    employeeId: 'svit-bob-employee',
    organizationId: 'SVIT',
    name: 'Bob Employee',
    email: 'bob@svit.eth',
    ensName: 'bob.svit.eth',
    walletAddress: '0x5555555555555555555555555555555555555555',
    status: 'ACTIVE'
  },
  'SVIT-G7H8-I9J0-K1L2': {
    employeeId: 'svit-carol-developer',
    organizationId: 'SVIT',
    name: 'Carol Developer',
    email: 'carol@svit.eth',
    ensName: 'carol.svit.eth',
    walletAddress: '0x6666666666666666666666666666666666666666',
    status: 'ACTIVE'
  },
  'SVIT-M3N4-O5P6-Q7R8': {
    employeeId: 'svit-dave-engineer',
    organizationId: 'SVIT',
    name: 'Dave Engineer',
    email: 'dave@svit.eth',
    ensName: 'dave.svit.eth',
    walletAddress: '0x7777777777777777777777777777777777777777',
    status: 'ACTIVE'
  }
};

export async function POST(request: NextRequest) {
  try {
    const { authKey, walletAddress } = await request.json();

    // Validate auth key format
    if (!authKey || !/^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(authKey)) {
      return NextResponse.json(
        { success: false, error: 'Invalid auth key format' },
        { status: 400 }
      );
    }

    // Check if auth key exists
    const employee = AUTH_KEYS[authKey as keyof typeof AUTH_KEYS];
    
    if (!employee) {
      return NextResponse.json(
        { success: false, error: 'Auth key not found' },
        { status: 404 }
      );
    }

    // Check if employee is active
    if (employee.status !== 'ACTIVE') {
      return NextResponse.json(
        { success: false, error: 'Auth key is not active' },
        { status: 403 }
      );
    }

    // If wallet address provided, bind it (in production, require signature)
    if (walletAddress) {
      employee.walletAddress = walletAddress;
    }

    // Create session token (in production, use JWT)
    const sessionToken = Buffer.from(JSON.stringify({
      employeeId: employee.employeeId,
      organizationId: employee.organizationId,
      walletAddress: employee.walletAddress,
      exp: Date.now() + 24 * 60 * 60 * 1000 // 24 hours
    })).toString('base64');

    // Set session cookie
    const response = NextResponse.json({
      success: true,
      employee: {
        id: employee.employeeId,
        name: employee.name,
        email: employee.email,
        ensName: employee.ensName,
        walletAddress: employee.walletAddress,
        organization: {
          id: employee.organizationId,
          name: 'SVIT Technologies'
        }
      },
      sessionToken
    });

    response.cookies.set('session', sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 24 * 60 * 60 // 24 hours
    });

    return response;

  } catch (error: any) {
    console.error('Auth error:', error);
    return NextResponse.json(
      { success: false, error: 'Authentication failed' },
      { status: 500 }
    );
  }
}

// Get current session
export async function GET(request: NextRequest) {
  try {
    const sessionCookie = request.cookies.get('session');
    
    if (!sessionCookie) {
      return NextResponse.json(
        { success: false, error: 'No active session' },
        { status: 401 }
      );
    }

    const session = JSON.parse(Buffer.from(sessionCookie.value, 'base64').toString());
    
    // Check expiration
    if (session.exp < Date.now()) {
      return NextResponse.json(
        { success: false, error: 'Session expired' },
        { status: 401 }
      );
    }

    // Find employee data
    const employee = Object.values(AUTH_KEYS).find(
      emp => emp.employeeId === session.employeeId
    );

    if (!employee) {
      return NextResponse.json(
        { success: false, error: 'Employee not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      employee: {
        id: employee.employeeId,
        name: employee.name,
        email: employee.email,
        ensName: employee.ensName,
        walletAddress: employee.walletAddress,
        organization: {
          id: employee.organizationId,
          name: 'SVIT Technologies'
        }
      }
    });

  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Invalid session' },
      { status: 401 }
    );
  }
}
