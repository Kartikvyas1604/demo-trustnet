/**
 * Demo Transaction Page
 * Showcases ALL 4 Bounties in One Interface
 * 
 * Features:
 * ✅ Yellow: Instant off-chain payments
 * ✅ Uniswap: Privacy swaps with ZK proofs
 * ✅ Sui: Fast private transfers & batch payroll
 * ✅ ENS: Human-readable payments (alice.svit.eth)
 */

'use client';

import { useState, useEffect } from 'react';
import { useWallet } from '@/hooks/useWallet';
import { useRouter } from 'next/navigation';

interface TransactionRoute {
  route: string;
  protocol?: string;
  reason: string;
  estimatedTime: string;
  estimatedGas: string;
}

interface Employee {
  id: string;
  name: string;
  email: string;
  ensName: string;
  walletAddress: string;
  organization: {
    id: string;
    name: string;
  };
}

export default function TransactionDemo() {
  const { address, isConnected, connect } = useWallet();
  const router = useRouter();
  
  // Auth state
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  
  // Form state
  const [recipient, setRecipient] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('USDC');
  const [privacyLevel, setPrivacyLevel] = useState('ORGANIZATION');
  
  // Transaction state
  const [routing, setRouting] = useState<TransactionRoute | null>(null);
  const [isRouting, setIsRouting] = useState(false);
  const [txStatus, setTxStatus] = useState<'idle' | 'pending' | 'success' | 'error'>('idle');
  const [txHash, setTxHash] = useState('');
  const [txDetails, setTxDetails] = useState<any>(null);

  // Stats
  const [stats, setStats] = useState({
    yellowChannelBalance: '50.00',
    totalTransactions: 42,
    gassSaved: '127.50',
  });

  // Recipient Balances (track balance for each ENS name) - Load from localStorage
  const [recipientBalances, setRecipientBalances] = useState<Record<string, number>>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('recipientBalances');
      if (saved) {
        try {
          return JSON.parse(saved);
        } catch (e) {
          console.error('Failed to parse saved balances:', e);
        }
      }
    }
    return {
      'alice.svit.eth': 0,
      'bob.svit.eth': 0,
      'carol.svit.eth': 0,
      'dave.svit.eth': 0,
      'charlie.svit.eth': 0,
    };
  });

  // Save balances to localStorage whenever they change
  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('recipientBalances', JSON.stringify(recipientBalances));
      console.log('💾 Auto-saved balances to localStorage:', recipientBalances);
    }
  }, [recipientBalances]);

  // Poll localStorage for changes from other tabs/sessions
  useEffect(() => {
    const interval = setInterval(() => {
      if (typeof window !== 'undefined') {
        const saved = localStorage.getItem('recipientBalances');
        if (saved) {
          try {
            const parsed = JSON.parse(saved);
            // Check if different from current state
            const isDifferent = JSON.stringify(parsed) !== JSON.stringify(recipientBalances);
            if (isDifferent) {
              console.log('🔄 Detected balance change from another session, updating...', parsed);
              setRecipientBalances(parsed);
            }
          } catch (e) {
            console.error('Failed to parse localStorage:', e);
          }
        }
      }
    }, 1000); // Check every second

    return () => clearInterval(interval);
  }, [recipientBalances]);

  // Balance update notification
  const [balanceUpdate, setBalanceUpdate] = useState<{show: boolean; name: string; amount: number} | null>(null);

  /**
   * Check authentication on mount
   */
  useEffect(() => {
    checkAuth();
    
    // Log initial localStorage state
    const saved = localStorage.getItem('recipientBalances');
    console.log('📦 Initial localStorage recipientBalances:', saved);
    console.log('📦 Parsed:', saved ? JSON.parse(saved) : 'none');
  }, []);

  const checkAuth = async () => {
    try {
      const response = await fetch('/api/auth/employee');
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setEmployee(data.employee);
        } else {
          router.push('/employee');
        }
      } else {
        router.push('/employee');
      }
    } catch (err) {
      router.push('/employee');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    // Clear cookie by calling logout endpoint (would need to create)
    document.cookie = 'session=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;';
    router.push('/employee');
  };

  /**
   * Get routing decision when amount/recipient changes
   */
  useEffect(() => {
    if (recipient && amount && parseFloat(amount) > 0) {
      getRoutingDecision();
    } else {
      setRouting(null);
    }
  }, [recipient, amount, currency, privacyLevel]);

  /**
   * Call backend to get routing decision
   */
  const getRoutingDecision = async () => {
    setIsRouting(true);
    try {
      const response = await fetch('/api/transactions/route', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: address,
          to: recipient,
          amount,
          currency,
          privacyLevel,
          organizationId: 'svit_demo',
        }),
      });

      const data = await response.json();
      setRouting(data);
    } catch (error) {
      console.error('Error getting routing:', error);
    } finally {
      setIsRouting(false);
    }
  };

  /**
   * Execute the transaction
   */
  const executeTransaction = async () => {
    if (!routing || !employee) return;

    setTxStatus('pending');
    setTxHash('');

    try {
      const response = await fetch('/api/transactions/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: address || employee.walletAddress,
          to: recipient,
          amount,
          currency,
          privacyLevel,
          organizationId: employee.organization.id,
          employeeId: employee.id,
          route: routing.route,
        }),
      });

      const data = await response.json();
      
      console.log('🔍 Transaction response:', data);
      console.log('🔍 Recipient ENS from API:', data.recipientENS);
      console.log('🔍 Current recipient balances:', recipientBalances);
      
      if (data.success) {
        setTxStatus('success');
        setTxHash(data.txHash);
        setTxDetails(data); // Store full transaction details
        
        // Update stats
        setStats(prev => ({
          ...prev,
          totalTransactions: prev.totalTransactions + 1,
          yellowChannelBalance: (parseFloat(prev.yellowChannelBalance) - parseFloat(amount)).toFixed(2),
        }));

        // Update recipient balance if ENS name
        const ensName = data.recipientENS?.toLowerCase();
        console.log('🔍 Looking for ENS in balances:', ensName);
        
        if (ensName && ensName.endsWith('.eth')) {
          const amountNum = parseFloat(amount) || 0;
          console.log('💰 Updating balance for', ensName, 'adding', amountNum);
          
          setRecipientBalances(prev => {
            const newBalance = (prev[ensName] || 0) + amountNum;
            const updated = {
              ...prev,
              [ensName]: newBalance
            };
            
            console.log('✅ New balance for', ensName, ':', newBalance);
            console.log('📦 Full balance state:', updated);
            
            // IMMEDIATELY save to localStorage
            localStorage.setItem('recipientBalances', JSON.stringify(updated));
            console.log('💾 SAVED to localStorage:', localStorage.getItem('recipientBalances'));
            
            // Show notification
            setBalanceUpdate({ show: true, name: ensName, amount: newBalance });
            setTimeout(() => setBalanceUpdate(null), 3000);
            
            return updated;
          });
        }

        // Reset form
        setTimeout(() => {
          setRecipient('');
          setAmount('');
          setTxStatus('idle');
          setTxDetails(null);
        }, 5000); // Extended to 5s to read the details
      } else {
        setTxStatus('error');
      }
    } catch (error) {
      console.error('Error executing transaction:', error);
      setTxStatus('error');
    }
  };

  // Show loading screen while checking auth
  if (authLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-teal-900 flex items-center justify-center">
        <div className="text-center">
          <div className="text-6xl mb-4">🔄</div>
          <p className="text-xl text-white">Loading TrustNet...</p>
        </div>
      </div>
    );
  }

  // Show error if not authenticated
  if (!employee) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-teal-900 flex items-center justify-center">
        <div className="text-center">
          <div className="text-6xl mb-4">⚠️</div>
          <p className="text-xl text-white mb-4">Authentication required</p>
          <button
            onClick={() => router.push('/employee')}
            className="px-6 py-3 bg-yellow-400 text-gray-900 font-bold rounded-lg hover:bg-yellow-500"
          >
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-teal-900 p-8">
      <div className="max-w-6xl mx-auto">
        {/* Balance Update Notification */}
        {balanceUpdate?.show && (
          <div className="fixed top-4 right-4 z-50 animate-slide-in-right">
            <div className="bg-green-500 text-white px-6 py-4 rounded-lg shadow-2xl border-2 border-green-400 flex items-center gap-3">
              <div className="text-2xl">💰</div>
              <div>
                <p className="font-bold">Balance Updated!</p>
                <p className="text-sm">{balanceUpdate.name}: ${balanceUpdate.amount.toFixed(2)}</p>
              </div>
            </div>
          </div>
        )}

        {/* Header with Employee Info */}
        <div className="text-center mb-8">
          <div className="flex justify-between items-start mb-4">
            <div className="text-left">
              <h1 className="text-4xl font-bold text-white mb-2">
                🏢 {employee.organization.name}
              </h1>
              <p className="text-lg text-blue-200">
                Welcome, {employee.name} ({employee.ensName})
              </p>
            </div>
            <button
              onClick={handleLogout}
              className="px-4 py-2 bg-red-500/20 hover:bg-red-500/30 text-red-300 rounded-lg border border-red-500/50 transition-colors"
            >
              🚪 Logout
            </button>
          </div>
          <p className="text-xl text-gray-300">
            Multi-Chain Privacy Payroll • Powered by Yellow, Uniswap v4, Sui & ENS
          </p>
        </div>

        {/* Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Transaction Form */}
          <div className="lg:col-span-2 bg-white/10 backdrop-blur-lg rounded-2xl p-8 border border-white/20">
            <h2 className="text-2xl font-bold text-white mb-6">Send Payment</h2>

            {!isConnected ? (
              <div className="text-center py-12">
                <p className="text-white mb-4">Using organization wallet: {employee.walletAddress?.slice(0, 6)}...{employee.walletAddress?.slice(-4)}</p>
                <button
                  onClick={connect}
                  className="px-8 py-4 bg-gradient-to-r from-purple-500 to-pink-500 rounded-xl text-white font-bold text-lg hover:scale-105 transition"
                >
                  Connect Personal Wallet (Optional)
                </button>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Recipient */}
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Recipient (ENS or Address)
                  </label>
                  <input
                    type="text"
                    value={recipient}
                    onChange={(e) => setRecipient(e.target.value)}
                    placeholder="alice.svit.eth or 0x..."
                    className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                  {/* ENS indicator */}
                  {recipient.toLowerCase().endsWith('.eth') && (
                    <div className="mt-2 flex items-center gap-2 text-sm">
                      <span className="text-green-400">🌐 ENS Name Detected</span>
                      <span className="text-gray-400">• Will be resolved on-chain</span>
                    </div>
                  )}
                </div>

                {/* Amount */}
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Amount
                  </label>
                  <div className="flex gap-4">
                    <input
                      type="number"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="0.00"
                      className="flex-1 px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                    <select
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                      className="px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                    >
                      <option value="USDC">USDC</option>
                      <option value="ETH">ETH</option>
                      <option value="SUI">SUI</option>
                    </select>
                  </div>
                </div>

                {/* Privacy Level */}
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Privacy Level
                  </label>
                  <div className="grid grid-cols-3 gap-4">
                    {['PUBLIC', 'ORGANIZATION', 'FULLY_PRIVATE'].map((level) => (
                      <button
                        key={level}
                        onClick={() => setPrivacyLevel(level)}
                        className={`px-4 py-3 rounded-xl font-medium transition ${
                          privacyLevel === level
                            ? 'bg-purple-500 text-white'
                            : 'bg-white/5 text-gray-300 hover:bg-white/10'
                        }`}
                      >
                        {level.split('_').join(' ')}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Routing Decision */}
                {routing && (
                  <div className="p-6 bg-gradient-to-r from-green-500/20 to-blue-500/20 rounded-xl border border-green-500/30">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-lg font-bold text-white">
                        🚀 Route: {(routing.route || routing.protocol || 'UNKNOWN').replace(/_/g, ' ')}
                      </h3>
                      {isRouting && (
                        <div className="animate-spin h-5 w-5 border-2 border-white border-t-transparent rounded-full" />
                      )}
                    </div>
                    <p className="text-gray-300 mb-4">{routing.reason}</p>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="text-gray-400">Est. Time:</span>
                        <span className="ml-2 text-white font-medium">{routing.estimatedTime}</span>
                      </div>
                      <div>
                        <span className="text-gray-400">Est. Gas:</span>
                        <span className="ml-2 text-white font-medium">{routing.estimatedGas}</span>
                      </div>
                    </div>

                    {/* Route-specific badges */}
                    <div className="flex gap-2 mt-4">
                      {routing.route === 'YELLOW_OFFCHAIN' && (
                        <span className="px-3 py-1 bg-yellow-500/20 text-yellow-300 rounded-full text-xs font-medium">
                          ⚡ Yellow Network
                        </span>
                      )}
                      {routing.route === 'UNISWAP_PRIVACY' && (
                        <span className="px-3 py-1 bg-pink-500/20 text-pink-300 rounded-full text-xs font-medium">
                          🔒 Uniswap v4 Privacy
                        </span>
                      )}
                      {(routing.route === 'SUI_DIRECT' || routing.route === 'SUI_BATCH') && (
                        <span className="px-3 py-1 bg-blue-500/20 text-blue-300 rounded-full text-xs font-medium">
                          🌊 Sui Blockchain
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {/* Send Button */}
                <button
                  onClick={executeTransaction}
                  disabled={!routing || txStatus === 'pending'}
                  className="w-full py-4 bg-gradient-to-r from-purple-500 to-pink-500 rounded-xl text-white font-bold text-lg hover:scale-105 transition disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
                >
                  {txStatus === 'pending' ? (
                    <span className="flex items-center justify-center gap-3">
                      <div className="animate-spin h-5 w-5 border-2 border-white border-t-transparent rounded-full" />
                      Processing...
                    </span>
                  ) : (
                    'Send Payment'
                  )}
                </button>

                {/* Transaction Status */}
                {txStatus === 'success' && txDetails && (
                  <div className="p-6 bg-green-500/20 border border-green-500/50 rounded-xl space-y-3">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="text-2xl">✅</div>
                      <p className="text-green-300 font-bold text-lg">Transaction Successful!</p>
                    </div>
                    
                    {/* Amount sent */}
                    <div className="bg-black/20 rounded-lg p-3">
                      <p className="text-xs text-gray-400 mb-1">Amount Sent</p>
                      <p className="text-xl font-bold text-white">{txDetails.amount}</p>
                    </div>

                    {/* Recipient with ENS */}
                    {txDetails.recipientENS && (
                      <div className="bg-black/20 rounded-lg p-3">
                        <p className="text-xs text-gray-400 mb-1">🌐 Recipient (ENS)</p>
                        <p className="text-green-300 font-semibold">{txDetails.recipientENS}</p>
                        <p className="text-xs text-gray-500 mt-1">Resolved to:</p>
                        <p className="text-xs text-gray-400 font-mono break-all">{txDetails.resolvedAddress}</p>
                        {/* Show balance update */}
                        {recipientBalances[txDetails.recipientENS] !== undefined && (
                          <div className="mt-2 pt-2 border-t border-green-500/30">
                            <p className="text-xs text-green-400 flex items-center gap-1">
                              💰 New Balance: <span className="font-bold text-yellow-300">${recipientBalances[txDetails.recipientENS].toFixed(2)}</span>
                            </p>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Protocol used */}
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-gray-400">Protocol:</span>
                      <span className="text-white font-semibold uppercase">
                        {txDetails.protocol === 'yellow' && '⚡ Yellow Network'}
                        {txDetails.protocol === 'uniswap' && '🔒 Uniswap v4'}
                        {txDetails.protocol === 'sui' && '🌊 Sui Blockchain'}
                      </span>
                    </div>

                    {/* Transaction hash */}
                    {txHash && (
                      <div className="bg-black/20 rounded-lg p-3">
                        <p className="text-xs text-gray-400 mb-1">Transaction Hash</p>
                        <p className="text-xs text-gray-300 font-mono break-all">{txHash}</p>
                      </div>
                    )}

                    {/* Explorer link */}
                    {txDetails.explorerUrl && (
                      <a
                        href={txDetails.explorerUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block text-center py-2 bg-green-500/30 hover:bg-green-500/40 rounded-lg text-green-300 text-sm font-semibold transition-colors"
                      >
                        View on Explorer →
                      </a>
                    )}
                  </div>
                )}

                {txStatus === 'error' && (
                  <div className="p-4 bg-red-500/20 border border-red-500/50 rounded-xl">
                    <p className="text-red-300 font-medium">❌ Transaction Failed</p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Stats Sidebar */}
          <div className="space-y-6">
            {/* Yellow Channel Stats */}
            <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-6 border border-white/20">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 bg-yellow-500 rounded-lg flex items-center justify-center">
                  ⚡
                </div>
                <h3 className="text-lg font-bold text-white">Yellow Channel</h3>
              </div>
              <div className="space-y-3">
                <div>
                  <p className="text-sm text-gray-400">Off-Chain Balance</p>
                  <p className="text-2xl font-bold text-white">${stats.yellowChannelBalance}</p>
                </div>
                <div className="h-px bg-white/10" />
                <div>
                  <p className="text-sm text-gray-400">Status</p>
                  <p className="text-green-400 font-medium">🟢 Active</p>
                </div>
              </div>
            </div>

            {/* Transaction Stats */}
            <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-6 border border-white/20">
              <h3 className="text-lg font-bold text-white mb-4">Stats</h3>
              <div className="space-y-4">
                <div>
                  <p className="text-sm text-gray-400">Total Transactions</p>
                  <p className="text-2xl font-bold text-white">{stats.totalTransactions}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-400">Gas Saved</p>
                  <p className="text-2xl font-bold text-green-400">${stats.gassSaved}</p>
                </div>
              </div>
            </div>

            {/* Bounties Showcase */}
            <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-6 border border-white/20">
              <h3 className="text-lg font-bold text-white mb-4">🏆 Bounties</h3>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-yellow-400">⚡</span>
                  <span className="text-sm text-gray-300">Yellow Network</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-pink-400">🦄</span>
                  <span className="text-sm text-gray-300">Uniswap v4 Privacy</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-blue-400">🌊</span>
                  <span className="text-sm text-gray-300">Sui Blockchain</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-purple-400">🏷️</span>
                  <span className="text-sm text-gray-300">ENS Integration</span>
                </div>
              </div>
            </div>

            {/* ENS Registry with Balances */}
            <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-6 border border-white/20">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-bold text-white">🌐 ENS Directory</h3>
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      const current = localStorage.getItem('recipientBalances');
                      alert('Current localStorage:\n' + current);
                      console.log('📦 Current localStorage:', current);
                    }}
                    className="text-xs text-blue-400 hover:text-blue-300 px-2 py-1 bg-blue-500/10 hover:bg-blue-500/20 rounded border border-blue-500/30 transition-colors"
                  >
                    Check
                  </button>
                  <button
                    onClick={() => {
                      if (confirm('Reset all ENS balances to $0?')) {
                        const reset = {
                          'alice.svit.eth': 0,
                          'bob.svit.eth': 0,
                          'carol.svit.eth': 0,
                          'dave.svit.eth': 0,
                          'charlie.svit.eth': 0,
                        };
                        setRecipientBalances(reset);
                        localStorage.setItem('recipientBalances', JSON.stringify(reset));
                        console.log('🔄 Reset all balances');
                      }
                    }}
                    className="text-xs text-red-400 hover:text-red-300 px-2 py-1 bg-red-500/10 hover:bg-red-500/20 rounded border border-red-500/30 transition-colors"
                  >
                    Reset
                  </button>
                </div>
              </div>
              <p className="text-xs text-gray-400 mb-3">💾 Shared balances (all sessions):</p>
              <div className="space-y-2">
                {[
                  { name: 'alice.svit.eth', emoji: '👩' },
                  { name: 'bob.svit.eth', emoji: '👨' },
                  { name: 'carol.svit.eth', emoji: '👩‍💻' },
                  { name: 'dave.svit.eth', emoji: '👨‍💻' },
                  { name: 'charlie.svit.eth', emoji: '🧑' },
                ].map((ens) => {
                  const balance = recipientBalances[ens.name] || 0;
                  const hasReceived = balance > 0;
                  
                  return (
                    <button
                      key={ens.name}
                      onClick={() => setRecipient(ens.name)}
                      className="w-full text-left px-3 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg transition-colors group"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span>{ens.emoji}</span>
                          <span className="text-sm text-green-300 font-mono group-hover:text-green-200">
                            {ens.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          {hasReceived && (
                            <span className="text-xs text-yellow-400 font-semibold">
                              ${balance.toFixed(2)}
                            </span>
                          )}
                          {hasReceived && (
                            <span className="text-xs text-green-400">✓</span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-gray-500 mt-3">
                💰 Balances update in real-time
              </p>
            </div>
          </div>
        </div>

        {/* Feature Highlights */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mt-12">
          <FeatureCard
            icon="⚡"
            title="Instant Payments"
            description="Off-chain transfers in <100ms with zero gas"
            color="yellow"
          />
          <FeatureCard
            icon="🔒"
            title="Full Privacy"
            description="ZK proofs hide identity & amounts on-chain"
            color="pink"
          />
          <FeatureCard
            icon="🌊"
            title="Sui PTBs"
            description="Batch 100+ employees in one transaction"
            color="blue"
          />
          <FeatureCard
            icon="🏷️"
            title="ENS Names"
            description="Pay alice.svit.eth instead of 0x..."
            color="purple"
          />
        </div>
      </div>
    </div>
  );
}

function FeatureCard({ icon, title, description, color }: any) {
  const colorMap: any = {
    yellow: 'from-yellow-500 to-orange-500',
    pink: 'from-pink-500 to-purple-500',
    blue: 'from-blue-500 to-teal-500',
    purple: 'from-purple-500 to-indigo-500',
  };

  return (
    <div className="bg-white/10 backdrop-blur-lg rounded-xl p-6 border border-white/20 hover:scale-105 transition">
      <div className={`w-12 h-12 bg-gradient-to-br ${colorMap[color]} rounded-lg flex items-center justify-center text-2xl mb-4`}>
        {icon}
      </div>
      <h3 className="text-lg font-bold text-white mb-2">{title}</h3>
      <p className="text-sm text-gray-400">{description}</p>
    </div>
  );
}
