'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

export default function Home() {
  const router = useRouter();

  useEffect(() => {
    // Auto-redirect to employee login
    router.push('/employee');
  }, [router]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-teal-900 flex items-center justify-center p-8">
      <div className="text-center">
        <div className="animate-spin rounded-full h-16 w-16 border-4 border-white border-t-transparent mx-auto mb-8"></div>
        <h1 className="text-4xl font-bold text-white mb-4">
          🚀 TrustNet Demo
        </h1>
        <p className="text-xl text-gray-300 mb-8">
          Redirecting to login...
        </p>
        <a 
          href="/employee"
          className="inline-block px-8 py-4 bg-white text-purple-900 rounded-xl font-bold text-lg hover:scale-105 transition"
        >
          Go to Demo →
        </a>
      </div>
    </div>
  );
}
