/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect } from 'react';
import FileScanner from './components/FileScanner';
import { LanguageProvider } from './lib/LanguageContext';

export default function App() {
  useEffect(() => {
    document.documentElement.classList.add('dark');
  }, []);

  return (
    <LanguageProvider>
      <div className="min-h-screen bg-slate-950 font-sans antialiased text-slate-100 selection:bg-indigo-900 selection:text-indigo-100 transition-colors duration-300">
        {/* Animated Background */}
        <div className="fixed inset-0 overflow-hidden pointer-events-none">
          <div className="absolute inset-0 bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:24px_24px] opacity-40"></div>
          <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-600/10 rounded-full blur-[120px] animate-pulse"></div>
          <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-blue-600/10 rounded-full blur-[120px] animate-pulse delay-700"></div>
          <div className="absolute top-[20%] right-[10%] w-[20%] h-[20%] bg-purple-600/5 rounded-full blur-[80px] animate-bounce duration-[10s]"></div>
        </div>
        
        <main className="relative z-10 py-12 px-4">
          <FileScanner />
        </main>
      </div>
    </LanguageProvider>
  );
}

