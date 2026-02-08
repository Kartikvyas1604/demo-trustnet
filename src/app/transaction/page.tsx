'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAccount, useConnect, useDisconnect, useSendTransaction, useWaitForTransactionReceipt } from 'wagmi';
import { parseEther, encodeFunctionData } from 'viem';
import { injected } from 'wagmi/connectors';
import { OldPoolWithdraw } from './old-pool-withdraw';
import { WithdrawFromPool } from './withdraw-from-pool';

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

// ENS Registry (maps ENS names to wallet addresses)
const ENS_REGISTRY: Record<string, string> = {
  'alice.svit.eth': '',  // Will be filled when user connects
  'bob.svit.eth': '',
  'carol.svit.eth': '',
  'dave.svit.eth': '',
  'charlie.svit.eth': '',
};

export default function PrivateTransaction() {
  const router = useRouter();
  
  // Wagmi hooks for real wallet connection
  const { address, isConnected } = useAccount();
  const { connect } = useConnect();
  const { disconnect } = useDisconnect();
  const { data: hash, isPending: isSending, sendTransaction } = useSendTransaction();
  const { isLoading: isConfirming, isSuccess: isConfirmed } = 
    useWaitForTransactionReceipt({ hash });
  
  // Auth state
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  
  // Form state
  const [recipient, setRecipient] = useState('');
  const [amount, setAmount] = useState('');
  const [txStatus, setTxStatus] = useState<'idle' | 'pending' | 'success' | 'error'>('idle');
  
  // Privacy mode (default: true to hide transactions on BaseScan)
  const [privacyMode, setPrivacyMode] = useState(true);
  
  // Privacy Pool contract address (Base Sepolia) - Simplified for withdrawals
  const PRIVACY_POOL_ADDRESS = '0xaeD1B46cB9213b1427b3197D655aa7a242d53fC4';
  
  // Off-chain balance tracking (since funds stay in pool)
  const [offChainBalances, setOffChainBalances] = useState<Record<string, string>>({});

  // ENS Registry with connected wallets (fetched from API)
  const [ensRegistry, setEnsRegistry] = useState<Record<string, string>>({
    'alice.svit.eth': '',
    'bob.svit.eth': '',
    'carol.svit.eth': '',
    'dave.svit.eth': '',
    'charlie.svit.eth': '',
  });

  // Fetch ENS registry from API
  const fetchENSRegistry = async () => {
    try {
      const response = await fetch('/api/ens/registry');
      if (response.ok) {
        const data = await response.json();
        if (data.success && data.registry) {
          setEnsRegistry(data.registry);
          console.log('📥 Fetched ENS registry from API:', data.registry);
        }
      }
    } catch (error) {
      console.error('Failed to fetch ENS registry:', error);
    }
  };

  // Register ENS name to API
  const registerENS = async (ensName: string, walletAddress: string) => {
    try {
      const response = await fetch('/api/ens/registry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ensName, walletAddress })
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          console.log('✅ Registered to API:', ensName, '→', walletAddress);
          // Update local state with full registry
          if (data.registry) {
            setEnsRegistry(data.registry);
          }
        }
      }
    } catch (error) {
      console.error('Failed to register ENS:', error);
    }
  };

  // Fetch off-chain balances from API
  const fetchBalances = async () => {
    try {
      const response = await fetch('/api/balances');
      if (response.ok) {
        const data = await response.json();
        if (data.success && data.balances) {
          setOffChainBalances(data.balances);
        }
      }
    } catch (error) {
      console.error('Failed to fetch balances:', error);
    }
  };

  // Poll API for updates every 2 seconds
  useEffect(() => {
    fetchENSRegistry(); // Initial fetch
    fetchBalances(); // Initial balance fetch
    
    const interval = setInterval(() => {
      fetchENSRegistry();
      fetchBalances();
    }, 2000);

    return () => clearInterval(interval);
  }, []);

  /**
   * Check authentication on mount
   */
  useEffect(() => {
    checkAuth();
  }, []);

  /**
   * When wallet connects, bind it to the employee's ENS name via API
   */
  useEffect(() => {
    if (isConnected && address && employee && employee.ensName) {
      registerENS(employee.ensName, address);
    }
  }, [isConnected, address, employee]);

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
    disconnect();
    document.cookie = 'session=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;';
    router.push('/employee');
  };

  const resolveENS = (name: string): string | null => {
    const normalized = name.toLowerCase().trim();
    if (normalized.endsWith('.eth')) {
      const address = ensRegistry[normalized];
      // Return address only if it exists and is not empty
      if (address && address !== '' && address.startsWith('0x')) {
        return address;
      }
      return null;
    }
    // If it's already an address, return it
    if (normalized.startsWith('0x') && normalized.length === 42) {
      return normalized;
    }
    return null;
  };

  const handleSendTransaction = async () => {
    if (!recipient || !amount || !isConnected) {
      alert('Please connect wallet and enter recipient + amount');
      return;
    }

    const recipientAddress = resolveENS(recipient);
    if (!recipientAddress) {
      alert(`Cannot resolve ${recipient}. Make sure they've connected their wallet or enter a valid address.`);
      return;
    }

    if (recipientAddress === '0x0000000000000000000000000000000000000000' || !recipientAddress) {
      alert(`${recipient} hasn't connected their wallet yet. Ask them to login and connect first!`);
      return;
    }

    try {
      setTxStatus('pending');
      
      if (privacyMode && PRIVACY_POOL_ADDRESS !== '0x0000000000000000000000000000000000000000') {
        // Privacy Mode: Use SVITPrivacyPool contract
        // This hides sender/recipient/amount on BaseScan
        // Only shows "SVIT verified transaction" event
        
        const privacyPoolABI = [
          {
            name: 'svitTransfer',
            type: 'function',
            stateMutability: 'payable',
            inputs: [{ name: 'recipient', type: 'address' }],
            outputs: []
          }
        ] as const;
        
        // Encode the transaction data
        const data = encodeFunctionData({
          abi: privacyPoolABI,
          functionName: 'svitTransfer',
          args: [recipientAddress as `0x${string}`]
        });
        
        // Send through privacy pool
        sendTransaction({
          to: PRIVACY_POOL_ADDRESS as `0x${string}`,
          value: parseEther(amount),
          data: data,
        });
      } else {
        // Direct transfer (visible on BaseScan)
        sendTransaction({
          to: recipientAddress as `0x${string}`,
          value: parseEther(amount),
        });
      }
      
    } catch (error: any) {
      console.error('Transaction error:', error);
      alert(`Transaction failed: ${error.message}`);
      setTxStatus('error');
    }
  };

  // Watch for transaction confirmation
  useEffect(() => {
    if (isConfirmed) {
      setTxStatus('success');
      
      // If privacy mode, credit recipient's off-chain balance
      if (privacyMode && recipient && amount) {
        fetch('/api/balances', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ recipient: recipient, amount: amount })
        }).then(res => {
          if (res.ok) {
            console.log(`✅ Credited ${recipient} with ${amount} ETH (off-chain)`);
            fetchBalances(); // Refresh balances
          }
        }).catch(err => console.error('Failed to credit balance:', err));
      }
      
      setTimeout(() => {
        setRecipient('');
        setAmount('');
        setTxStatus('idle');
      }, 5000);
    }
  }, [isConfirmed]);

  // Show loading screen while checking auth
  if (authLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-teal-900 flex items-center justify-center">
        <div className="text-center">
          <div className="text-6xl mb-4">🔄</div>
          <p className="text-xl text-white">Loading...</p>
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
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 p-8">
        <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex justify-between items-start mb-4">
            <div className="text-left">
              <h1 className="text-4xl font-bold text-white mb-2">
                🛡️ {employee.organization.name}
              </h1>
              <p className="text-lg text-blue-200">
                {employee.name} • {employee.ensName}
              </p>
            </div>
            <button
              onClick={handleLogout}
              className="px-4 py-2 bg-red-500/20 hover:bg-red-500/30 text-red-300 rounded-lg border border-red-500/50 transition-colors text-sm"
            >
              Logout
            </button>
          </div>
        </div>

        {/* Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Transaction Form */}
          <div className="lg:col-span-2 bg-white/10 backdrop-blur-lg rounded-2xl p-8 border border-white/20">
            <h2 className="text-2xl font-bold text-white mb-6">Private Transaction</h2>

            {/* Wallet Connection */}
            <div className="mb-6 p-4 bg-blue-500/20 border border-blue-500/50 rounded-xl">
              {!isConnected ? (
                <div className="text-center">
                  <p className="text-white mb-4">Connect your wallet to send transactions</p>
                  <button
                    onClick={() => connect({ connector: injected() })}
                    className="px-6 py-3 bg-gradient-to-r from-blue-500 to-purple-500 rounded-xl text-white font-bold hover:scale-105 transition"
                  >
                    🦊 Connect MetaMask
                  </button>
                </div>
              ) : (
                <div>
                  <p className="text-green-300 font-semibold mb-2">✅ Wallet Connected</p>
                  <p className="text-sm text-white font-mono">{address}</p>
                  <p className="text-xs text-blue-200 mt-2">
                    Bound to: {employee.ensName}
                  </p>
                  
                  {/* Withdraw from Current Pool */}
                  <div className="mt-3">
                    <WithdrawFromPool myAddress={address || ''} />
                  </div>
                  
                  {/* Old Pool Balance Migration */}
                  {employee && offChainBalances[employee.ensName] && parseFloat(offChainBalances[employee.ensName]) > 0 && (
                    <div className="mt-3">
                      <OldPoolWithdraw balance={offChainBalances[employee.ensName]} myAddress={employee.ensName} />
                    </div>
                  )}
                  
                  <button
                    onClick={() => disconnect()}
                    className="mt-3 text-xs text-red-300 hover:text-red-200"
                  >
                    Disconnect
                  </button>
                </div>
              )}
            </div>

            {isConnected && (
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
                  {recipient.toLowerCase().endsWith('.eth') && (
                    <div className="mt-2">
                      {resolveENS(recipient) && resolveENS(recipient) !== '0x0000000000000000000000000000000000000000' ? (
                        <p className="text-xs text-green-400">
                          ✅ Resolves to: {resolveENS(recipient)}
                        </p>
                      ) : (
                        <p className="text-xs text-yellow-400">
                          ⚠️ {recipient} hasn't connected their wallet yet
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Amount */}
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Amount (ETH on Base Sepolia)
                  </label>
                  <input
                    type="number"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.01"
                    step="0.001"
                    min="0"
                    className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>

                {/* Privacy Mode Toggle */}
                <div className="p-4 bg-gradient-to-r from-green-500/20 to-blue-500/20 border border-green-500/50 rounded-xl">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">🔒</span>
                      <div>
                        <p className="text-white font-semibold">Privacy Mode</p>
                        <p className="text-xs text-gray-300">
                          {privacyMode ? 'Hides recipient on BaseScan - funds go to pool' : 'Normal transaction (public)'}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => setPrivacyMode(!privacyMode)}
                      className={`relative w-14 h-7 rounded-full transition-colors ${
                        privacyMode ? 'bg-green-500' : 'bg-gray-600'
                      }`}
                    >
                      <div
                        className={`absolute top-1 left-1 w-5 h-5 bg-white rounded-full transition-transform ${
                          privacyMode ? 'transform translate-x-7' : ''
                        }`}
                      />
                    </button>
                  </div>
                  {privacyMode && PRIVACY_POOL_ADDRESS === '0x0000000000000000000000000000000000000000' && (
                    <p className="text-xs text-yellow-400 mt-2">
                      ⚠️ Privacy contract not deployed yet. Deploy SVITPrivacyPool first.
                    </p>
                  )}
                  {privacyMode && PRIVACY_POOL_ADDRESS !== '0x0000000000000000000000000000000000000000' && (
                    <div className="mt-3 p-2 bg-green-500/10 border border-green-400/30 rounded-lg">
                      <p className="text-xs text-green-300 font-semibold mb-2">✅ Privacy enabled:</p>
                      <ul className="text-xs text-green-200 space-y-1.5">
                        <li>• Transaction goes to privacy pool contract</li>
                        <li>• Recipient address NOT visible on BaseScan</li>
                        <li>• Balance tracked off-chain</li>
                        <li>• Withdraw stuck funds using orange button above</li>
                      </ul>
                    </div>
                  )}
                </div>

                {/* Send Button */}
                <button
                  onClick={handleSendTransaction}
                  disabled={!recipient || !amount || isSending || isConfirming}
                  className="w-full py-4 bg-gradient-to-r from-purple-500 to-pink-500 rounded-xl text-white font-bold text-lg hover:scale-105 transition disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
                >
                  {isSending || isConfirming ? (
                    <span className="flex items-center justify-center gap-3">
                      <div className="animate-spin h-5 w-5 border-2 border-white border-t-transparent rounded-full" />
                      {isSending ? 'Sending...' : 'Confirming...'}
                    </span>
                  ) : (
                    '� Send Transaction'
                  )}
                </button>

                {/* Transaction Status */}
                {hash && (
                  <div className="p-4 bg-blue-500/20 border border-blue-500/50 rounded-xl">
                    <p className="text-blue-300 font-medium mb-2">📡 Transaction Submitted</p>
                    <p className="text-xs text-gray-400 break-all font-mono">{hash}</p>
                    <a
                      href={`https://sepolia.basescan.org/tx/${hash}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-blue-300 hover:text-blue-200 mt-2 inline-block"
                    >
                      View on BaseScan →
                    </a>
                  </div>
                )}

                {isConfirmed && (
                  <div className="p-4 bg-green-500/20 border border-green-500/50 rounded-xl">
                    <p className="text-green-300 font-bold text-lg">✅ Transaction Confirmed!</p>
                    <p className="text-sm text-gray-300 mt-2">
                      Sent {amount} ETH to {recipient}
                    </p>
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

          {/* Sidebar */}
          <div className="space-y-6">
            {/* ENS Directory */}
            <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-6 border border-white/20">
                  <h3 className="text-lg font-bold text-white mb-4">🌐 Registered ENS Names</h3>
              <p className="text-xs text-gray-400 mb-3">Click to send (must connect wallet first):</p>
              <div className="space-y-2">
                {[
                  { name: 'alice.svit.eth', emoji: '👩' },
                  { name: 'bob.svit.eth', emoji: '👨' },
                  { name: 'carol.svit.eth', emoji: '👩‍💻' },
                  { name: 'dave.svit.eth', emoji: '👨‍💻' },
                  { name: 'charlie.svit.eth', emoji: '🧑' },
                ].map((ens) => {
                  const address = ensRegistry[ens.name];
                  const isConnected = address && address !== '' && address !== '0x0000000000000000000000000000000000000000';
                  
                  return (
                    <button
                      key={ens.name}
                      onClick={() => setRecipient(ens.name)}
                      disabled={!isConnected}
                      className="w-full text-left px-3 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg transition-colors group disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span>{ens.emoji}</span>
                          <span className="text-sm text-green-300 font-mono group-hover:text-green-200">
                            {ens.name}
                          </span>
                        </div>
                        {isConnected ? (
                          <span className="text-xs text-green-400">✓</span>
                        ) : (
                          <span className="text-xs text-gray-500">○</span>
                        )}
                      </div>
                      {isConnected && (
                        <>
                          <p className="text-xs text-gray-400 font-mono mt-1 truncate">
                            {address}
                          </p>
                          {offChainBalances[ens.name] && parseFloat(offChainBalances[ens.name]) > 0 && (
                            <p className="text-xs text-purple-400 mt-1">
                              💰 Pool Balance: {offChainBalances[ens.name]} ETH
                            </p>
                          )}
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
              <button
                onClick={async () => {
                  if (confirm('Reset all ENS connections? This will affect all users!')) {
                    try {
                      const response = await fetch('/api/ens/registry', {
                        method: 'DELETE'
                      });
                      if (response.ok) {
                        console.log('🔄 Reset all ENS bindings via API');
                        fetchENSRegistry(); // Refresh from API
                      }
                    } catch (error) {
                      console.error('Failed to reset:', error);
                    }
                  }
                }}
                className="mt-4 w-full text-xs text-red-400 hover:text-red-300 py-2 bg-red-500/10 hover:bg-red-500/20 rounded border border-red-500/30 transition-colors"
              >
                Reset All Connections
              </button>
            </div>

            {/* Network Info */}
            <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-6 border border-white/20">
              <h3 className="text-lg font-bold text-white mb-4">🌐 Network</h3>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-gray-400 text-sm">Chain:</span>
                  <span className="text-white font-semibold">Base Sepolia</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400 text-sm">Chain ID:</span>
                  <span className="text-white font-semibold">84532</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400 text-sm">Currency:</span>
                  <span className="text-white font-semibold">ETH</span>
                </div>
              </div>
              <a
                href="https://www.coinbase.com/faucet"
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 block text-center py-2 bg-blue-500/20 hover:bg-blue-500/30 rounded-lg text-blue-300 text-sm font-semibold transition-colors"
              >
                Get Test ETH →
              </a>
            </div>

            {/* Security Features */}
            <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-6 border border-white/20">
              <h3 className="text-lg font-bold text-white mb-4">🔒 Security</h3>
              <div className="space-y-2 text-sm text-gray-300">
                <div className="flex items-center gap-2">
                  <span>✅</span>
                  <span>Enterprise Authentication</span>
                </div>
                <div className="flex items-center gap-2">
                  <span>✅</span>
                  <span>Web3 Wallet Integration</span>
                </div>
                <div className="flex items-center gap-2">
                  <span>✅</span>
                  <span>ENS Registry</span>
                </div>
                <div className="flex items-center gap-2">
                  <span>✅</span>
                  <span>Base Network</span>
                </div>
                <div className="flex items-center gap-2">
                  <span>✅</span>
                  <span>Privacy Pool</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
