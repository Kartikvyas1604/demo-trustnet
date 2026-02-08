'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function EmployeeLogin() {
  const router = useRouter();
  const [authKey, setAuthKey] = useState('');
  const [walletAddress, setWalletAddress] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showGuide, setShowGuide] = useState(false);

  // Check for existing session
  useEffect(() => {
    checkSession();
  }, []);

  const checkSession = async () => {
    try {
      const response = await fetch('/api/auth/employee');
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          router.push('/demo');
        }
      }
    } catch (err) {
      // No active session, stay on login page
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const response = await fetch('/api/auth/employee', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          authKey: authKey.toUpperCase().trim(),
          walletAddress: walletAddress.trim() || undefined
        })
      });

      const data = await response.json();

      if (data.success) {
        // Redirect to demo
        router.push('/demo');
      } else {
        setError(data.error || 'Authentication failed');
      }
    } catch (err: any) {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const demoKeys = [
    { key: 'SVIT-A1B2-C3D4-E5F6', name: 'Bob Employee', role: 'Employee' },
    { key: 'SVIT-G7H8-I9J0-K1L2', name: 'Carol Developer', role: 'Developer' },
    { key: 'SVIT-M3N4-O5P6-Q7R8', name: 'Dave Engineer', role: 'Engineer' }
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900">
      <div className="container mx-auto px-4 py-12">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-5xl font-bold text-white mb-4">
            🏢 Employee Login
          </h1>
          <p className="text-xl text-blue-200">
            Enter your organization auth key to access TrustNet
          </p>
        </div>

        {/* Login Card */}
        <div className="max-w-md mx-auto">
          <div className="bg-white/10 backdrop-blur-lg rounded-2xl shadow-2xl p-8 border border-white/20">
            <form onSubmit={handleLogin} className="space-y-6">
              {/* Auth Key Input */}
              <div>
                <label className="block text-white font-semibold mb-2">
                  🔑 Authentication Key
                </label>
                <input
                  type="text"
                  value={authKey}
                  onChange={(e) => setAuthKey(e.target.value)}
                  placeholder="XXXX-XXXX-XXXX-XXXX"
                  className="w-full px-4 py-3 rounded-lg bg-white/20 border border-white/30 text-white placeholder-white/50 font-mono text-lg tracking-wider focus:outline-none focus:ring-2 focus:ring-yellow-400 focus:border-transparent"
                  required
                  maxLength={19}
                />
                <p className="text-xs text-blue-200 mt-2">
                  Format: XXXX-XXXX-XXXX-XXXX
                </p>
              </div>

              {/* Wallet Address (Optional) */}
              <div>
                <label className="block text-white font-semibold mb-2">
                  👛 Wallet Address <span className="text-xs text-blue-300">(Optional)</span>
                </label>
                <input
                  type="text"
                  value={walletAddress}
                  onChange={(e) => setWalletAddress(e.target.value)}
                  placeholder="0x..."
                  className="w-full px-4 py-3 rounded-lg bg-white/20 border border-white/30 text-white placeholder-white/50 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-yellow-400 focus:border-transparent"
                />
                <p className="text-xs text-blue-200 mt-2">
                  Connect your wallet to enable transactions
                </p>
              </div>

              {/* Error Message */}
              {error && (
                <div className="bg-red-500/20 border border-red-500 rounded-lg p-3">
                  <p className="text-red-200 text-sm">⚠️ {error}</p>
                </div>
              )}

              {/* Login Button */}
              <button
                type="submit"
                disabled={loading || !authKey}
                className="w-full bg-gradient-to-r from-yellow-400 to-yellow-500 text-gray-900 font-bold py-4 rounded-lg hover:from-yellow-500 hover:to-yellow-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all transform hover:scale-105 shadow-lg"
              >
                {loading ? '🔄 Authenticating...' : '🚀 Access TrustNet'}
              </button>
            </form>

            {/* Demo Keys Toggle */}
            <div className="mt-6 border-t border-white/20 pt-6">
              <button
                onClick={() => setShowGuide(!showGuide)}
                className="w-full text-blue-300 hover:text-yellow-400 text-sm font-semibold transition-colors"
              >
                {showGuide ? '▼' : '▶'} Demo Auth Keys
              </button>

              {showGuide && (
                <div className="mt-4 space-y-3">
                  <p className="text-xs text-blue-200 mb-3">
                    Use these demo keys for testing (SVIT Technologies):
                  </p>
                  {demoKeys.map((demo) => (
                    <div
                      key={demo.key}
                      className="bg-white/5 rounded-lg p-3 border border-white/10"
                    >
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <p className="text-white font-semibold text-sm">{demo.name}</p>
                          <p className="text-blue-300 text-xs">{demo.role}</p>
                        </div>
                        <button
                          onClick={() => setAuthKey(demo.key)}
                          className="bg-yellow-400/20 hover:bg-yellow-400/30 text-yellow-300 px-3 py-1 rounded text-xs font-semibold transition-colors"
                        >
                          Use Key
                        </button>
                      </div>
                      <code className="text-xs text-green-300 font-mono break-all">
                        {demo.key}
                      </code>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Info Cards */}
          <div className="mt-8 grid grid-cols-2 gap-4">
            <div className="bg-white/10 backdrop-blur-lg rounded-xl p-4 border border-white/20 text-center">
              <div className="text-3xl mb-2">⚡</div>
              <div className="text-sm text-white font-semibold">Yellow Network</div>
              <div className="text-xs text-blue-200 mt-1">Instant Payments</div>
            </div>
            <div className="bg-white/10 backdrop-blur-lg rounded-xl p-4 border border-white/20 text-center">
              <div className="text-3xl mb-2">🔒</div>
              <div className="text-sm text-white font-semibold">Uniswap v4</div>
              <div className="text-xs text-blue-200 mt-1">Privacy Swaps</div>
            </div>
            <div className="bg-white/10 backdrop-blur-lg rounded-xl p-4 border border-white/20 text-center">
              <div className="text-3xl mb-2">🚀</div>
              <div className="text-sm text-white font-semibold">Sui Blockchain</div>
              <div className="text-xs text-blue-200 mt-1">High Performance</div>
            </div>
            <div className="bg-white/10 backdrop-blur-lg rounded-xl p-4 border border-white/20 text-center">
              <div className="text-3xl mb-2">🌐</div>
              <div className="text-sm text-white font-semibold">ENS Integration</div>
              <div className="text-xs text-blue-200 mt-1">Human-Readable</div>
            </div>
          </div>

          {/* Bounty Badges */}
          <div className="mt-6 text-center">
            <p className="text-xs text-blue-300 mb-3">🏆 ETHGlobal HackMoney 2026 Bounties</p>
            <div className="flex justify-center gap-2 flex-wrap">
              <span className="bg-yellow-500/20 text-yellow-300 text-xs px-3 py-1 rounded-full border border-yellow-500/50">
                Yellow Network
              </span>
              <span className="bg-pink-500/20 text-pink-300 text-xs px-3 py-1 rounded-full border border-pink-500/50">
                Uniswap v4
              </span>
              <span className="bg-blue-500/20 text-blue-300 text-xs px-3 py-1 rounded-full border border-blue-500/50">
                Sui
              </span>
              <span className="bg-purple-500/20 text-purple-300 text-xs px-3 py-1 rounded-full border border-purple-500/50">
                ENS
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
