import React, { useState, useCallback } from 'react';
import { generateSummary, generateSpeech } from './services/geminiService';
import type { GroundingChunk } from './types';
import { AudioPlayer } from './components/AudioPlayer';
import { Spinner } from './components/Spinner';
import { SourceLinkIcon, DownloadIcon, CopyIcon, CheckIcon } from './components/IconComponents';
import { createWavBlobFromBase64 } from './utils/audio';

type Status = 'idle' | 'summarizing' | 'speaking' | 'success' | 'error';

export default function App(): React.ReactElement {
  const [articleText, setArticleText] = useState<string>('');
  const [summary, setSummary] = useState<string>('');
  const [audioData, setAudioData] = useState<string | null>(null);
  const [sources, setSources] = useState<GroundingChunk[]>([]);
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState<string | null>(null);
  const [isCopied, setIsCopied] = useState<boolean>(false);

  const handleSubmit = useCallback(async () => {
    if (!articleText.trim()) {
      setError('Please paste an article to summarize.');
      setStatus('error');
      return;
    }

    setStatus('summarizing');
    setError(null);
    setSummary('');
    setAudioData(null);
    setSources([]);

    try {
      const summaryResult = await generateSummary(articleText);
      setSummary(summaryResult.summary);
      setSources(summaryResult.sources);

      setStatus('speaking');
      const audioResult = await generateSpeech(summaryResult.summary);
      setAudioData(audioResult);

      setStatus('success');
    } catch (e) {
      console.error(e);
      const errorMessage = e instanceof Error ? e.message : 'An unknown error occurred.';
      setError(`Failed to generate summary. ${errorMessage}`);
      setStatus('error');
    }
  }, [articleText]);

  const handleDownload = useCallback(() => {
    if (!audioData) return;
    try {
      const wavBlob = createWavBlobFromBase64(audioData);
      const url = URL.createObjectURL(wavBlob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.download = 'summary.wav';
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      a.remove();
    } catch (e) {
      console.error("Failed to create download link:", e);
      // Don't set a global error, just log it.
    }
  }, [audioData]);

  const handleCopy = useCallback(() => {
    if (!summary || isCopied) return;
    navigator.clipboard.writeText(summary).then(() => {
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    }).catch(err => {
      console.error('Failed to copy summary to clipboard:', err);
    });
  }, [summary, isCopied]);

  const getStatusMessage = (): string => {
    switch (status) {
      case 'summarizing':
        return 'Analyzing and summarizing the article...';
      case 'speaking':
        return 'Converting summary to audio...';
      default:
        return '';
    }
  };

  const isLoading = status === 'summarizing' || status === 'speaking';

  return (
    <div className="min-h-screen bg-slate-900 text-slate-200 font-sans flex flex-col items-center p-4 sm:p-6 md:p-8">
      <div className="w-full max-w-4xl mx-auto flex flex-col gap-8">
        <header className="text-center">
          <h1 className="text-4xl sm:text-5xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-indigo-600">
            News Audio Summarizer
          </h1>
          <p className="mt-2 text-slate-400 text-lg">
            Your daily news, summarized and ready to listen.
          </p>
        </header>

        <main className="bg-slate-800/50 rounded-xl shadow-2xl p-6 sm:p-8 border border-slate-700">
          <div className="flex flex-col gap-6">
            <label htmlFor="article-input" className="text-xl font-semibold text-slate-300">
              Paste your news article below
            </label>
            <textarea
              id="article-input"
              value={articleText}
              onChange={(e) => setArticleText(e.target.value)}
              placeholder="Start by pasting the full text of a news article here..."
              className="w-full h-64 p-4 bg-slate-900 border border-slate-700 rounded-lg resize-y focus:ring-2 focus:ring-cyan-500 focus:outline-none transition-shadow duration-300"
              disabled={isLoading}
            />
            <button
              onClick={handleSubmit}
              disabled={isLoading || !articleText}
              className="w-full sm:w-auto self-center px-8 py-3 bg-gradient-to-r from-cyan-500 to-indigo-600 text-white font-bold rounded-full hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:scale-100 transform transition-all duration-300 ease-in-out shadow-lg hover:shadow-cyan-500/50"
            >
              {isLoading ? 'Generating...' : 'Create Audio Summary'}
            </button>
          </div>
        </main>

        {isLoading && (
          <div className="flex flex-col items-center gap-4 p-8 bg-slate-800/50 rounded-xl border border-slate-700">
            <Spinner />
            <p className="text-cyan-400 animate-pulse">{getStatusMessage()}</p>
          </div>
        )}

        {status === 'error' && error && (
          <div className="p-4 bg-red-900/50 border border-red-700 text-red-300 rounded-lg text-center">
            <p className="font-semibold">Error</p>
            <p>{error}</p>
          </div>
        )}

        {status === 'success' && (
          <div className="flex flex-col gap-8 bg-slate-800/50 rounded-xl shadow-2xl p-6 sm:p-8 border border-slate-700">
            <h2 className="text-3xl font-bold text-center text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-indigo-600">
              Your Summary
            </h2>
            
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              {audioData && <AudioPlayer audioData={audioData} />}
              <div className="flex items-center gap-2">
                <button
                  onClick={handleCopy}
                  disabled={isCopied}
                  className="flex items-center gap-2 px-6 py-3 bg-slate-700 text-slate-300 font-semibold rounded-full hover:bg-slate-600 transform transition-all duration-300 ease-in-out disabled:opacity-75"
                  title="Copy summary text to clipboard"
                  aria-label="Copy summary text"
                >
                  {isCopied ? <CheckIcon className="w-5 h-5 text-green-400" /> : <CopyIcon className="w-5 h-5" />}
                  <span>{isCopied ? 'Copied!' : 'Copy'}</span>
                </button>
                {audioData && (
                    <button
                        onClick={handleDownload}
                        className="flex items-center gap-2 px-6 py-3 bg-slate-700 text-slate-300 font-semibold rounded-full hover:bg-slate-600 transform transition-all duration-300 ease-in-out"
                        title="Download audio as WAV file"
                        aria-label="Download audio summary"
                    >
                        <DownloadIcon className="w-5 h-5" />
                        <span>Download</span>
                    </button>
                )}
              </div>
            </div>

            <div>
              <h3 className="text-xl font-semibold mb-3 text-slate-300">Summary Text</h3>
              <p className="bg-slate-900 p-4 rounded-lg border border-slate-700 whitespace-pre-wrap leading-relaxed">
                {summary}
              </p>
            </div>

            {sources.length > 0 && (
              <div>
                <h3 className="text-xl font-semibold mb-3 text-slate-300">Sources</h3>
                <ul className="flex flex-col gap-3">
                  {sources.map((source, index) => (
                    <li key={index}>
                      <a
                        href={source.web.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 p-3 bg-slate-900 rounded-lg border border-slate-700 hover:bg-slate-700/50 hover:border-cyan-500 transition-all duration-300"
                      >
                        <SourceLinkIcon className="w-5 h-5 text-cyan-400 flex-shrink-0" />
                        <span className="truncate text-slate-300">{source.web.title}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}