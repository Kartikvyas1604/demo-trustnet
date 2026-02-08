'use client';

import { useState } from 'react';
import { useWriteContract, useWaitForTransactionReceipt } from 'wagmi';

const PRIVACY_POOL_ADDRESS = '0xaeD1B46cB9213b1427b3197D655aa7a242d53fC4';

export function WithdrawFromPool({ myAddress }: { myAddress: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const [manualCommitment, setManualCommitment] = useState('');
  
  const { data: hash, isPending, writeContract } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  // Withdraw using commitment hash (for svitTransfer deposits)
  const handleWithdraw = (depositCommitment: string, amount: bigint) => {
    try {
      const poolABI = [
        {
          name: 'withdrawWithCommitment',
          type: 'function',
          stateMutability: 'nonpayable',
          inputs: [
            { name: 'commitment', type: 'bytes32' },
            { name: 'recipient', type: 'address' }
          ],
          outputs: []
        }
      ] as const;

      // Use withdrawWithCommitment for svitTransfer deposits
      writeContract({
        address: PRIVACY_POOL_ADDRESS as `0x${string}`,
        abi: poolABI,
        functionName: 'withdrawWithCommitment',
        args: [depositCommitment as `0x${string}`, myAddress as `0x${string}`],
      });
    } catch (error: any) {
      console.error('Withdrawal error:', error);
      alert(`❌ Withdrawal failed: ${error.message}`);
    }
  };

  // Manual withdrawal with commitment hash from BaseScan
  const handleManualWithdraw = () => {
    if (!manualCommitment || !manualCommitment.startsWith('0x') || manualCommitment.length !== 66) {
      alert('❌ Invalid commitment hash. Must be 66 characters starting with 0x');
      return;
    }
    
    // We don't know the amount, so pass 0 (not used in withdrawal)
    handleWithdraw(manualCommitment, 0n);
  };

  if (isSuccess) {
    setTimeout(() => {
      alert('✅ Withdrawal successful! Check your wallet.');
      setIsOpen(false);
      window.location.reload();
    }, 2000);
  }

  return (
    <>
      <div className="mb-4">
        <button
          onClick={() => setIsOpen(true)}
          className="w-full px-4 py-3 bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white font-semibold rounded-xl transition shadow-lg"
        >
          💰 Withdraw My Deposits from Pool
        </button>
      </div>

      {isOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 rounded-2xl p-6 max-w-2xl w-full border-2 border-purple-500/50 max-h-[90vh] overflow-y-auto">
            <h3 className="text-2xl font-bold text-white mb-4">
              💰 Withdraw from Privacy Pool
            </h3>
            
            <div className="mb-4 p-4 bg-blue-500/10 border border-blue-400/30 rounded-lg">
              <p className="text-sm text-blue-200 mb-2">
                <strong>How to withdraw your deposit:</strong>
              </p>
              <ol className="text-xs text-blue-300 space-y-1 list-decimal list-inside">
                <li>Find your deposit transaction on BaseScan (link below)</li>
                <li>Click the "Logs" tab on your transaction page</li>
                <li>Copy the commitment hash (topic[1] in the SVITDeposit event)</li>
                <li>Paste it below and click "Withdraw"</li>
              </ol>
            </div>

            <div className="mb-4 p-4 bg-purple-500/10 border border-purple-400/30 rounded-lg">
              <h4 className="text-sm font-semibold text-purple-300 mb-3">
                Withdraw Your Deposit
              </h4>
              
              <div className="space-y-3">
                <p className="text-xs text-purple-200">
                  Find your deposit transaction on BaseScan and copy the <strong>commitment hash</strong> from the Logs tab.
                </p>
                
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">
                    Commitment Hash (66 characters starting with 0x)
                  </label>
                  <input
                    type="text"
                    value={manualCommitment}
                    onChange={(e) => setManualCommitment(e.target.value)}
                    placeholder="0x..."
                    className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white text-xs font-mono placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
                
                <button
                  onClick={handleManualWithdraw}
                  disabled={!manualCommitment || isPending || isConfirming}
                  className="w-full px-4 py-3 bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white font-bold rounded-xl transition disabled:opacity-50 disabled:cursor-not-allowed shadow-lg"
                >
                  {isPending || isConfirming ? '⏳ Withdrawing...' : '💸 Withdraw to My Wallet'}
                </button>
                
                <div className="pt-2 space-y-2 border-t border-purple-400/20">
                  <p className="text-xs font-semibold text-purple-200">Quick Links:</p>
                  <a
                    href={`https://sepolia.basescan.org/address/${PRIVACY_POOL_ADDRESS}#events`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block text-xs text-blue-400 hover:text-blue-300 underline"
                  >
                    📋 View all pool deposits on BaseScan ↗
                  </a>
                  <a
                    href={`https://sepolia.basescan.org/address/${myAddress}#tokentxns`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block text-xs text-blue-400 hover:text-blue-300 underline"
                  >
                    🔍 View my transactions on BaseScan ↗
                  </a>
                </div>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => {
                  setIsOpen(false);
                  setManualCommitment('');
                }}
                className="flex-1 px-4 py-3 bg-gray-600 hover:bg-gray-700 text-white rounded-xl transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
