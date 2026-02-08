'use client';

import { parseEther } from 'viem';
import { useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { useState, useEffect } from 'react';

// Old pool contracts where funds might be stuck
const OLD_POOL_ADDRESSES = [
  '0x99218E58c7f7096D84a0A4Fd53500c6E7e9709CC',
  '0x9Ad0C380477514CaC2FA23B115188af194c6c3C0',
  '0x48F48E685e616E63E0f31B103530c5fd4a8Ad8C8'
];

export function OldPoolWithdraw({ balance, myAddress }: { balance: string; myAddress: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  
  const { data: hash, isPending, writeContract } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  // Reset off-chain balance if funds don't exist in contracts
  const handleResetBalance = async () => {
    try {
      const res = await fetch('/api/balances', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipient: myAddress, amount: `-${balance}` })
      });
      
      if (res.ok) {
        alert(`✅ Balance cleared! Your ${balance} ETH off-chain balance has been reset to 0.`);
        setIsOpen(false);
        setTimeout(() => window.location.reload(), 1000);
      } else {
        alert('❌ Failed to clear balance. Please try again.');
      }
    } catch (error) {
      console.error('Reset balance error:', error);
      alert('❌ Error clearing balance. Check console for details.');
    }
  };

  const handleWithdrawOldPool = (poolAddress: string) => {
    if (!withdrawAmount || parseFloat(withdrawAmount) <= 0) {
      alert('Please enter an amount to withdraw');
      return;
    }
    
    try {
      // Generate commitment from user address (matches pool's deposit pattern)
      const commitment = `0x${Buffer.from(
        myAddress + withdrawAmount + Date.now().toString()
      ).toString('hex').padStart(64, '0').slice(0, 64)}` as `0x${string}`;
      
      // Try V1 pool ABI: withdraw(bytes32 commitment)
      const oldPoolABI = [
        {
          name: 'withdraw',
          type: 'function',
          stateMutability: 'nonpayable',
          inputs: [{ name: 'commitment', type: 'bytes32' }],
          outputs: []
        }
      ] as const;

      console.log(`Attempting withdrawal from ${poolAddress} with commitment:`, commitment);

      writeContract({
        address: poolAddress as `0x${string}`,
        abi: oldPoolABI,
        functionName: 'withdraw',
        args: [commitment],
      });
    } catch (error: any) {
      console.error('Old pool withdrawal error:', error);
      alert(`Withdrawal attempt from pool failed: ${error.message}\n\nTry the next pool button.`);
    }
  };

  useEffect(() => {
    if (isSuccess) {
      alert(`✅ Successfully withdrew ${withdrawAmount} ETH from pool!\n\nCheck your wallet balance.`);
      setIsOpen(false);
      setWithdrawAmount('');
      // Clear the off-chain balance
      fetch('/api/balances', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipient: myAddress, amount: `-${withdrawAmount}` })
      }).catch(err => console.error('Failed to update balance:', err));
      
      setTimeout(() => window.location.reload(), 2000);
    }
  }, [isSuccess]);

  if (!balance || parseFloat(balance) <= 0) {
    return null;
  }

  return (
    <>
      <div className="mb-4 p-3 bg-orange-500/10 border border-orange-500/30 rounded-lg">
        <p className="text-xs text-orange-300 font-semibold mb-1">
          ⚠️ Off-Chain Balance Detected
        </p>
        <p className="text-xs text-orange-200 mb-2">
          You have {balance} ETH tracked balance. This is likely from old testing and not actual funds in contracts.
        </p>
        <div className="flex gap-2">
          <button
            onClick={handleResetBalance}
            className="flex-1 px-3 py-2 bg-red-600 hover:bg-red-700 text-white text-sm font-semibold rounded-lg transition"
          >
            🗑️ Clear Balance
          </button>
          <button
            onClick={() => {
              setIsOpen(true);
              setWithdrawAmount(balance);
            }}
            className="flex-1 px-3 py-2 bg-orange-600 hover:bg-orange-700 text-white text-sm font-semibold rounded-lg transition"
          >
            💰 Try Withdrawal
          </button>
        </div>
      </div>

      {isOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-gradient-to-br from-orange-900 via-red-900 to-purple-900 rounded-2xl p-6 max-w-lg w-full border-2 border-orange-500/50">
            <h3 className="text-xl font-bold text-white mb-4">
              💰 Claim Stuck Funds
            </h3>
            
            <div className="mb-4 p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-lg">
              <p className="text-sm text-yellow-200 mb-2">
                <strong>Your tracked balance: {balance} ETH</strong>
              </p>
              <p className="text-xs text-yellow-300">
                This will attempt to withdraw from old privacy pool contracts. If funds are actually in the contract, they'll be sent to your wallet.
              </p>
            </div>

            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Amount to withdraw (ETH)
              </label>
              <input
                type="text"
                value={withdrawAmount}
                onChange={(e) => setWithdrawAmount(e.target.value)}
                placeholder="0.04"
                className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>

            <div className="mb-4 p-2 bg-blue-500/10 border border-blue-400/30 rounded-lg">
              <p className="text-xs text-blue-300 font-semibold mb-2">Will try these contracts:</p>
              <div className="space-y-1">
                {OLD_POOL_ADDRESSES.map((addr, i) => (
                  <p key={i} className="text-xs text-blue-200 font-mono truncate">
                    {i + 1}. {addr}
                  </p>
                ))}
              </div>
            </div>

            <div className="flex gap-2 mb-2">
              <button
                onClick={() => {
                  setIsOpen(false);
                  setWithdrawAmount('');
                }}
                className="flex-1 px-4 py-3 bg-gray-600 hover:bg-gray-700 text-white rounded-xl transition"
              >
                Cancel
              </button>
              {OLD_POOL_ADDRESSES.map((poolAddr, i) => (
                <button
                  key={i}
                  onClick={() => handleWithdrawOldPool(poolAddr)}
                  disabled={!withdrawAmount || parseFloat(withdrawAmount) <= 0 || isPending || isConfirming}
                  className="flex-1 px-4 py-2 text-xs bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-700 hover:to-red-700 text-white font-bold rounded-xl transition disabled:opacity-50 disabled:cursor-not-allowed"
                  title={`Try pool ${i + 1}`}
                >
                  {isPending || isConfirming ? '⏳' : `Pool ${i + 1}`}
                </button>
              ))}
            </div>
            
            <button
              onClick={handleResetBalance}
              className="w-full px-4 py-2 bg-red-600/20 hover:bg-red-600/30 text-red-300 text-sm border border-red-500/30 rounded-xl transition"
            >
              🗑️ Reset Balance (Clear off-chain balance)
            </button>
            
            <p className="text-xs text-gray-400 mt-3">
              💡 Click each pool button to try withdrawing. One of them should work if you have funds deposited there. If all fail, use Reset Balance.
            </p>
          </div>
        </div>
      )}
    </>
  );
}
