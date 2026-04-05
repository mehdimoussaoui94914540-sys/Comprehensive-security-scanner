import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Upload, 
  ShieldCheck, 
  ShieldAlert, 
  ShieldX, 
  FileText, 
  AlertTriangle, 
  CheckCircle2, 
  XCircle, 
  Loader2, 
  Info,
  ChevronRight,
  RefreshCw,
  Link as LinkIcon,
  Search,
  Languages,
  History,
  Trash2,
  Clock
} from 'lucide-react';
import { analyzeFile, ScanResult } from '../lib/scannerEngine';
import { useLanguage } from '../lib/LanguageContext';
import { Language } from '../lib/translations';

export default function FileScanner() {
  const { t, language, setLanguage, isRtl } = useLanguage();
  const [file, setFile] = useState<File | null>(null);
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'file' | 'url'>('file');
  const [history, setHistory] = useState<{ name: string, score: number, level: string, date: string }[]>([]);

  React.useEffect(() => {
    const savedHistory = localStorage.getItem('scan_history');
    if (savedHistory) {
      try {
        setHistory(JSON.parse(savedHistory));
      } catch (e) {
        console.error("Failed to parse history", e);
      }
    }
  }, []);

  const addToHistory = (name: string, score: number, level: string) => {
    const newEntry = { name, score, level, date: new Date().toISOString() };
    const updatedHistory = [newEntry, ...history].slice(0, 10); // Keep last 10
    setHistory(updatedHistory);
    localStorage.setItem('scan_history', JSON.stringify(updatedHistory));
  };

  const clearHistory = () => {
    setHistory([]);
    localStorage.removeItem('scan_history');
  };
  const [url, setUrl] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [showLanguages, setShowLanguages] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      setResult(null);
      setError(null);
    }
  };

  const startScan = async () => {
    if (!file) return;
    setScanning(true);
    setError(null);
    
    try {
      const reader = new FileReader();
      
      // Determine if we should read as text or binary
      const isText = file.type.startsWith('text/') || 
                     ['.js', '.ts', '.py', '.sh', '.bat', '.ps1', '.ps1', '.php', '.html', '.css', '.json'].some(ext => file.name.endsWith(ext));
      
      const MAX_SAMPLE_SIZE = 1024 * 1024; // 1MB sample
      const isLarge = file.size > MAX_SAMPLE_SIZE * 3;

      const contentPromise = new Promise<string | ArrayBuffer | { start: string | ArrayBuffer, middle: string | ArrayBuffer, end: string | ArrayBuffer }>((resolve, reject) => {
        if (!isLarge) {
          reader.onload = () => resolve(reader.result as string | ArrayBuffer);
          reader.onerror = reject;
          if (isText) reader.readAsText(file);
          else reader.readAsArrayBuffer(file);
        } else {
          // Read start, middle and end of large file
          const readChunk = (blob: Blob, asText: boolean) => new Promise<string | ArrayBuffer>((res, rej) => {
            const r = new FileReader();
            r.onload = () => res(r.result as string | ArrayBuffer);
            r.onerror = rej;
            if (asText) r.readAsText(blob);
            else r.readAsArrayBuffer(blob);
          });

          const middleStart = Math.floor(file.size / 2) - Math.floor(MAX_SAMPLE_SIZE / 2);

          Promise.all([
            readChunk(file.slice(0, MAX_SAMPLE_SIZE), isText),
            readChunk(file.slice(middleStart, middleStart + MAX_SAMPLE_SIZE), isText),
            readChunk(file.slice(file.size - MAX_SAMPLE_SIZE), isText)
          ]).then(([start, middle, end]) => resolve({ start, middle, end })).catch(reject);
        }
      });


      const content = await contentPromise;
      const scanResult = await analyzeFile(file.name, file.type || 'unknown', file.size, content);
      setResult(scanResult);
      addToHistory(file.name, scanResult.safetyScore, scanResult.riskLevel);
    } catch (err) {
      console.error(err);
      setError(t('errorScan'));
    } finally {
      setScanning(false);
    }
  };

  const startUrlScan = async () => {
    if (!url) return;
    setScanning(true);
    setError(null);
    setResult(null);

    try {
      const response = await fetch('/api/proxy-fetch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || t('errorFetch'));
      }

      const { data, contentType, contentLength } = await response.json();
      
      // Convert base64 back to ArrayBuffer
      const binaryString = atob(data);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      const buffer = bytes.buffer;

      const fileName = url.split('/').pop()?.split('?')[0] || 'downloaded_file';
      
      const scanResult = await analyzeFile(fileName, contentType, contentLength || buffer.byteLength, buffer);
      setResult(scanResult);
      addToHistory(fileName, scanResult.safetyScore, scanResult.riskLevel);
    } catch (err) {
      console.error(err);
      setError(t('errorFetch'));
    } finally {
      setScanning(false);
    }
  };

  const getRiskLabel = (level: string) => {
    switch (level) {
      case 'Low': return t('low');
      case 'Medium': return t('medium');
      case 'High': return t('high');
      case 'Critical': return t('critical');
      default: return level;
    }
  };

  const getRiskColor = (level: string) => {
    switch (level) {
      case 'Low': return 'text-emerald-500 bg-emerald-50 dark:bg-emerald-950/30 border-emerald-100 dark:border-emerald-900/50';
      case 'Medium': return 'text-amber-500 bg-amber-50 dark:bg-amber-950/30 border-amber-100 dark:border-amber-900/50';
      case 'High': return 'text-orange-500 bg-orange-50 dark:bg-orange-950/30 border-orange-100 dark:border-orange-900/50';
      case 'Critical': return 'text-rose-500 bg-rose-50 dark:bg-rose-950/30 border-rose-100 dark:border-rose-900/50';
      default: return 'text-slate-500 bg-slate-50 dark:bg-slate-900 border-slate-100 dark:border-slate-800';
    }
  };


  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-emerald-600 dark:text-emerald-400';
    if (score >= 50) return 'text-amber-600 dark:text-amber-400';
    return 'text-rose-600 dark:text-rose-400';
  };


  return (
    <div className={`max-w-5xl mx-auto space-y-12 ${isRtl ? 'font-arabic' : ''}`} dir={isRtl ? 'rtl' : 'ltr'}>
      {/* Language Selector */}
      <div className="flex justify-end">
        <div className="relative">
          <button 
            onClick={() => setShowLanguages(!showLanguages)}
            className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <Languages className="w-4 h-4" />
            <span className="text-sm font-medium">
              {language === 'ar' ? 'العربية' : 
               language === 'en' ? 'English' : 
               language === 'fr' ? 'Français' : 
               language === 'es' ? 'Español' : 
               language === 'de' ? 'Deutsch' : 
               language === 'zh' ? '中文' : 
               language === 'ja' ? '日本語' : 
               language === 'ru' ? 'Русский' : 
               language === 'pt' ? 'Português' : 'Italiano'}
            </span>
          </button>
          <AnimatePresence>
            {showLanguages && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                className="absolute right-0 mt-2 w-48 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl z-50 overflow-hidden"
              >
                {[
                  { code: 'ar', name: 'العربية' },
                  { code: 'en', name: 'English' },
                  { code: 'fr', name: 'Français' },
                  { code: 'es', name: 'Español' },
                  { code: 'de', name: 'Deutsch' },
                  { code: 'zh', name: '中文' },
                  { code: 'ja', name: '日本語' },
                  { code: 'ru', name: 'Русский' },
                  { code: 'pt', name: 'Português' },
                  { code: 'it', name: 'Italiano' }
                ].map((lang) => (
                  <button
                    key={lang.code}
                    onClick={() => {
                      setLanguage(lang.code as Language);
                      setShowLanguages(false);
                    }}
                    className={`w-full text-left px-4 py-2 text-sm hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors ${language === lang.code ? 'text-indigo-600 dark:text-indigo-400 font-bold bg-indigo-50/50 dark:bg-indigo-950/30' : 'text-slate-600 dark:text-slate-400'}`}
                  >
                    {lang.name}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Header */}
      <header className="text-center space-y-6">
        <motion.div 
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="w-24 h-24 bg-indigo-600 rounded-3xl mx-auto flex items-center justify-center shadow-2xl shadow-indigo-500/20"
        >
          <ShieldCheck className="w-12 h-12 text-white" />
        </motion.div>
        <h1 className="text-4xl font-bold text-slate-900 dark:text-white tracking-tight">{t('title')}</h1>
        <p className="text-slate-500 dark:text-slate-400 text-lg max-w-xl mx-auto">
          {t('subtitle')}
        </p>
      </header>

      {/* Tabs */}
      <div className="flex justify-center gap-4 mb-8">
        <button
          onClick={() => { setActiveTab('file'); setResult(null); setError(null); }}
          className={`px-6 py-2 rounded-full font-bold transition-all ${activeTab === 'file' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200 dark:shadow-indigo-900/20' : 'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-800'}`}
        >
          {t('tabFile')}
        </button>
        <button
          onClick={() => { setActiveTab('url'); setResult(null); setError(null); }}
          className={`px-6 py-2 rounded-full font-bold transition-all ${activeTab === 'url' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200 dark:shadow-indigo-900/20' : 'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-800'}`}
        >
          {t('tabUrl')}
        </button>
      </div>

      {/* Upload Area / URL Input */}
      {activeTab === 'file' ? (
        <section className="bg-white dark:bg-slate-900 rounded-3xl border-2 border-dashed border-slate-200 dark:border-slate-800 p-12 text-center transition-all hover:border-indigo-400 dark:hover:border-indigo-500 group relative overflow-hidden shadow-sm">
          <input 
            type="file" 
            className="hidden" 
            ref={fileInputRef} 
            onChange={handleFileChange}
          />
          
          <div className="space-y-6 relative z-10">
            {file ? (
              <div className="flex flex-col items-center space-y-4">
                <div className="p-4 bg-indigo-50 dark:bg-indigo-950/50 rounded-2xl">
                  <FileText className="w-12 h-12 text-indigo-600 dark:text-indigo-400" />
                </div>
                <div>
                  <p className="text-xl font-semibold text-slate-900 dark:text-white">{file.name}</p>
                  <p className="text-slate-500 dark:text-slate-400">
                    {file.size > 1024 * 1024 * 1024 
                      ? `${(file.size / (1024 * 1024 * 1024)).toFixed(2)} GB` 
                      : `${(file.size / (1024 * 1024)).toFixed(2)} MB`}
                  </p>
                </div>
                <div className="flex gap-3">
                  <button 
                    onClick={startScan}
                    disabled={scanning}
                    className="px-8 py-3 bg-indigo-600 text-white rounded-xl font-semibold hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-200 dark:shadow-indigo-900/20 disabled:opacity-50 flex items-center gap-2"
                  >
                    {scanning ? <Loader2 className="w-5 h-5 animate-spin" /> : <ShieldCheck className="w-5 h-5" />}
                    {scanning ? t('scanningDeep') : t('btnStartScan')}
                  </button>
                  <button 
                    onClick={() => fileInputRef.current?.click()}
                    disabled={scanning}
                    className="px-8 py-3 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-xl font-semibold hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                  >
                    {t('btnChangeFile')}
                  </button>
                </div>
              </div>
            ) : (
              <div 
                onClick={() => fileInputRef.current?.click()}
                className="cursor-pointer space-y-4"
              >
                <div className="w-20 h-20 bg-indigo-50 dark:bg-indigo-950/50 rounded-full flex items-center justify-center mx-auto group-hover:scale-110 transition-transform">
                  <Upload className="w-10 h-10 text-indigo-600 dark:text-indigo-400" />
                </div>
                <div className="space-y-1">
                  <p className="text-2xl font-bold text-slate-900 dark:text-white">{t('dropzoneTitle')}</p>
                  <p className="text-slate-500 dark:text-slate-400">{t('dropzoneSub')}</p>
                </div>
              </div>
            )}
          </div>
        </section>
      ) : (
        <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-12 text-center shadow-sm space-y-6">
          <div className="w-20 h-20 bg-indigo-50 dark:bg-indigo-950/50 rounded-full flex items-center justify-center mx-auto">
            <LinkIcon className="w-10 h-10 text-indigo-600 dark:text-indigo-400" />
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white">{t('urlTitle')}</h2>
            <p className="text-slate-500 dark:text-slate-400">{t('urlSub')}</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 max-w-2xl mx-auto">
            <input
              type="url"
              placeholder={t('urlPlaceholder')}
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="flex-1 px-6 py-4 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none text-slate-900 dark:text-white"
            />
            <button
              onClick={startUrlScan}
              disabled={scanning || !url}
              className="px-8 py-4 bg-indigo-600 text-white rounded-2xl font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-200 dark:shadow-indigo-900/20 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {scanning ? <Loader2 className="w-5 h-5 animate-spin" /> : <Search className="w-5 h-5" />}
              {scanning ? t('btnScanning') : t('btnScanUrl')}
            </button>
          </div>
        </section>
      )}

      {/* Error Message */}
      <AnimatePresence>
        {error && (
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="p-4 bg-rose-50 dark:bg-rose-950/30 border border-rose-100 dark:border-rose-900/50 rounded-2xl flex items-center gap-3 text-rose-600 dark:text-rose-400"
          >
            <AlertTriangle className="w-5 h-5" />
            <p className="font-medium">{error}</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Results Section */}
      <AnimatePresence>
        {result && (
          <motion.div 
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            className="grid grid-cols-1 md:grid-cols-3 gap-6"
          >
            {/* Main Score Card */}
            <div className="md:col-span-1 bg-white dark:bg-slate-900 p-8 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm space-y-6 flex flex-col items-center text-center">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">{t('safetyScore')}</h3>
              <div className="relative w-40 h-40 flex items-center justify-center">
                <svg className="w-full h-full transform -rotate-90">
                  <circle
                    cx="80"
                    cy="80"
                    r="70"
                    fill="transparent"
                    stroke="currentColor"
                    strokeWidth="12"
                    className="text-slate-100 dark:text-slate-800"
                  />
                  <motion.circle
                    cx="80"
                    cy="80"
                    r="70"
                    fill="transparent"
                    stroke="currentColor"
                    strokeWidth="12"
                    strokeDasharray={440}
                    initial={{ strokeDashoffset: 440 }}
                    animate={{ strokeDashoffset: 440 - (440 * result.safetyScore) / 100 }}
                    className={getScoreColor(result.safetyScore)}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className={`text-4xl font-black ${getScoreColor(result.safetyScore)}`}>
                    {result.safetyScore}%
                  </span>
                </div>
              </div>
              <div className={`px-4 py-2 rounded-full border text-sm font-bold ${getRiskColor(result.riskLevel)}`}>
                {t('riskLevel')}: {getRiskLabel(result.riskLevel)}
              </div>
            </div>

            {/* Detailed Report */}
            <div className="md:col-span-2 bg-white dark:bg-slate-900 p-8 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm space-y-8">
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
                  <Info className="w-5 h-5" />
                  <h3 className="text-xl font-bold">{t('summary')}</h3>
                </div>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed text-lg">
                  {result.summary}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                {/* Threats */}
                <div className="space-y-4">
                  <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-500" />
                    {t('threatsFound')}
                  </h4>
                  <ul className="space-y-2">
                    {result.threats.length > 0 ? result.threats.map((threat, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-slate-600 dark:text-slate-400 text-sm">
                        <XCircle className="w-4 h-4 text-rose-400 mt-0.5 shrink-0" />
                        {threat}
                      </li>
                    )) : (
                      <li className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 text-sm">
                        <CheckCircle2 className="w-4 h-4" />
                        {t('noThreats')}
                      </li>
                    )}
                  </ul>
                </div>

                {/* Recommendations */}
                <div className="space-y-4">
                  <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-indigo-500" />
                    {t('recommendations')}
                  </h4>
                  <ul className="space-y-2">
                    {result.recommendations.map((rec, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-slate-600 dark:text-slate-400 text-sm">
                        <ChevronRight className={`w-4 h-4 text-indigo-400 mt-0.5 shrink-0 ${isRtl ? 'rotate-180' : ''}`} />
                        {rec}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Technical Info */}
              <div className="p-4 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-100 dark:border-slate-800">
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                  <span className="font-bold text-slate-700 dark:text-slate-300">{t('fileInfo')}: </span>
                  {result.fileTypeInfo}
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* History Section */}
      {history.length > 0 && !scanning && !result && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="mt-12 space-y-4"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-slate-400">
              <History className="w-5 h-5" />
              <h3 className="font-bold">{t('historyTitle')}</h3>
            </div>
            <button 
              onClick={clearHistory}
              className="text-xs text-rose-500 hover:text-rose-400 flex items-center gap-1 transition-colors"
            >
              <Trash2 className="w-3 h-3" />
              {t('clearHistory')}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {history.map((item, idx) => (
              <div 
                key={idx}
                className="p-4 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl flex items-center justify-between group hover:border-indigo-500/30 transition-all"
              >
                <div className="flex items-center gap-3 overflow-hidden">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    item.score > 80 ? 'bg-emerald-500/10 text-emerald-500' :
                    item.score > 50 ? 'bg-amber-500/10 text-amber-500' :
                    'bg-rose-500/10 text-rose-500'
                  }`}>
                    <span className="text-xs font-bold">{item.score}%</span>
                  </div>
                  <div className="overflow-hidden">
                    <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{item.name}</p>
                    <div className="flex items-center gap-2 text-[10px] text-slate-500">
                      <Clock className="w-3 h-3" />
                      <span>{new Date(item.date).toLocaleDateString()}</span>
                    </div>
                  </div>
                </div>
                <div className={`text-[10px] font-bold px-2 py-1 rounded-md border ${getRiskColor(item.level)}`}>
                  {getRiskLabel(item.level)}
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {/* Footer Info */}
      <footer className="text-center pt-12 border-t border-slate-100 dark:border-slate-800">
        <div className="inline-flex items-center gap-2 px-4 py-2 bg-slate-50 dark:bg-slate-900 rounded-full text-slate-500 dark:text-slate-400 text-sm">
          <RefreshCw className="w-4 h-4" />
          <span>{t('footerText')}</span>
        </div>
      </footer>

    </div>
  );
}
