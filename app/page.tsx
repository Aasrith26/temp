'use client';

import { useCallback, useState, useEffect } from 'react';
import { useDropzone } from 'react-dropzone';
import dynamic from 'next/dynamic';
import { UploadCloud, FileText, Loader, BotMessageSquare, ChevronDown } from 'lucide-react';

const PdfDisplay = dynamic(() => import('./components/PdfDisplay'), { 
  ssr: false,
  loading: () => <div className="flex justify-center items-center h-full"><Loader className="animate-spin" /></div>
});

type AppStatus = 'idle' | 'uploading' | 'uploaded' | 'processing' | 'complete' | 'error';
interface ResultData { summary: any; [key: string]: any; }

export default function DocumentParserPage() {
  const [files, setFiles] = useState<File[]>([]);
  const [status, setStatus] = useState<AppStatus>('idle');
  const [jobId, setJobId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [results, setResults] = useState<ResultData | null>(null);
  const [selectedDoc, setSelectedDoc] = useState<File | null>(null);
  const [selectedJsonView, setSelectedJsonView] = useState<'summary' | 'document'>('document');

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    setFiles(acceptedFiles);
    setStatus('uploading');
    setErrorMessage('');
    const formData = new FormData();
    acceptedFiles.forEach(file => formData.append('files', file));
    try {
      const response = await fetch('http://localhost:8000/upload-documents/', { method: 'POST', body: formData });
      if (!response.ok) throw new Error('File upload failed.');
      await response.json();
      setStatus('uploaded');
    } catch (error) {
      setErrorMessage('Upload failed. Please ensure the backend is running.');
      setStatus('error');
    }
  }, []);

  const handleProcess = async () => {
    setStatus('processing');
    setErrorMessage('');
    try {
      const response = await fetch('http://localhost:8000/process-documents/', { method: 'POST' });
      if (!response.ok) throw new Error('Failed to start processing.');
      const data = await response.json();
      setJobId(data.job_id);
    } catch (error) {
      setErrorMessage('Could not start processing. Please check the backend.');
      setStatus('error');
    }
  };

  useEffect(() => {
    if (status !== 'processing' || !jobId) return;
    const intervalId = setInterval(async () => {
      try {
        const response = await fetch(`http://localhost:8000/process/status/${jobId}`);
        if (!response.ok) return;
        const data = await response.json();
        if (data.status === 'completed') {
          clearInterval(intervalId);
          await fetchAllResults();
          setStatus('complete');
          setSelectedDoc(files[0] || null);
        } else if (data.status === 'failed') {
          clearInterval(intervalId);
          setErrorMessage(data.error || 'Processing failed on the backend.');
          setStatus('error');
        }
      } catch (error) { console.error('Polling error:', error); }
    }, 3000);
    return () => clearInterval(intervalId);
  }, [status, jobId, files]);

  const fetchAllResults = async () => {
    try {
      const summaryRes = await fetch('http://localhost:8000/results/_summary.json');
      const summaryData = await summaryRes.json();
      const allResults: ResultData = { summary: summaryData };
      for (const file of files) {
        const docName = file.name.replace('.pdf', '.json');
        const docRes = await fetch(`http://localhost:8000/results/${docName}`);
        allResults[file.name] = await docRes.json();
      }
      setResults(allResults);
    } catch (error) {
      setErrorMessage('Could not retrieve processing results.');
      setStatus('error');
    }
  };

  // --- THIS IS THE MISSING LINE THAT NEEDS TO BE ADDED BACK ---
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/pdf': ['.pdf'] },
  });
  // -----------------------------------------------------------
  
  const renderContent = () => {
    switch (status) {
      case 'processing':
        return (
          <div className="text-center">
            <Loader className="h-12 w-12 mx-auto animate-spin text-blue-500 mb-4" />
            <h2 className="text-2xl font-semibold text-slate-700">Processing Documents...</h2>
            <p className="text-slate-500 mt-2">This may take a few moments while we analyze your files.</p>
          </div>
        );

      case 'complete':
        return (
          <div className="w-full max-w-screen-2xl h-[90vh] flex flex-col">
            <h1 className="text-3xl font-bold text-slate-800 mb-6 text-center">Document Analysis Dashboard</h1>
            <div className="flex-grow flex flex-col lg:flex-row gap-6 min-h-0">
              {/* Left Panel: Document Viewer */}
              <div className="lg:w-1/2 bg-white rounded-xl shadow-lg flex flex-col border border-slate-200">
                <div className="p-4 border-b border-slate-200">
                  <label htmlFor="doc-selector" className="text-sm font-medium text-slate-500 mb-2 block">
                    Select Document to Preview
                  </label>
                  <div className="relative">
                    <select
                      id="doc-selector"
                      className="w-full appearance-none bg-slate-50 border border-slate-300 text-slate-800 font-semibold p-3 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none cursor-pointer"
                      value={selectedDoc?.name || ''}
                      onChange={(e) => setSelectedDoc(files.find(f => f.name === e.target.value) || null)}
                    >
                      {files.map(file => (
                        <option key={file.name} value={file.name}>{file.name}</option>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 pointer-events-none" />
                  </div>
                </div>
                <div className="flex-grow overflow-y-auto p-4">
                  {selectedDoc ? <PdfDisplay file={selectedDoc} /> : <p>Select a document to view.</p>}
                </div>
              </div>

              {/* Right Panel: JSON Viewer */}
              <div className="lg:w-1/2 bg-gray-800 rounded-xl shadow-lg flex flex-col border border-gray-700">
                <div className="p-4 border-b border-gray-700 flex justify-between items-center">
                  <h3 className="text-lg font-semibold text-white">Analysis Results</h3>
                  <div className="flex gap-2">
                    <button onClick={() => setSelectedJsonView('document')} className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${selectedJsonView === 'document' ? 'bg-blue-600 text-white' : 'bg-gray-700 text-slate-300 hover:bg-gray-600'}`}>
                      Document
                    </button>
                    <button onClick={() => setSelectedJsonView('summary')} className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${selectedJsonView === 'summary' ? 'bg-blue-600 text-white' : 'bg-gray-700 text-slate-300 hover:bg-gray-600'}`}>
                      Summary
                    </button>
                  </div>
                </div>
                <div className="flex-grow overflow-y-auto font-mono text-sm p-4">
                  <pre className="text-green-300 whitespace-pre-wrap break-words">
                    <code>
                      {JSON.stringify(
                        selectedJsonView === 'summary' 
                          ? results?.summary 
                          : results?.[selectedDoc?.name || ''], 
                        null, 
                        2
                      )}
                    </code>
                  </pre>
                </div>
              </div>
            </div>
          </div>
        );
      
      default:
        return (
          <div className="w-full max-w-2xl text-center">
            <h1 className="text-4xl font-bold text-slate-800 mb-2">Intelligent Document Parser</h1>
            <p className="text-slate-500 mb-8">Upload your PDFs to automatically extract structured data.</p>
            <div {...getRootProps()} className={`p-10 border-2 border-dashed rounded-xl cursor-pointer transition-colors ${isDragActive ? 'border-blue-500 bg-blue-50' : 'border-slate-300 bg-white hover:border-blue-400'}`}>
              <input {...getInputProps()} />
              <UploadCloud className="h-16 w-16 mx-auto text-slate-400 mb-4" />
              <h2 className="text-2xl font-semibold text-slate-700">Drag & Drop Your PDFs Here</h2>
              <p className="text-slate-500 mt-2">or click to select files</p>
            </div>
            {status === 'uploading' && <p className="mt-4 text-blue-600 font-semibold">Uploading...</p>}
            {files.length > 0 && status === 'uploaded' && (
              <div className="mt-6 text-left">
                <h3 className="font-semibold text-lg text-slate-700">Ready to Process:</h3>
                <ul className="list-disc list-inside bg-slate-100 p-4 rounded-md mt-2 border border-slate-200">
                  {files.map(file => (<li key={file.name} className="flex items-center gap-2 text-slate-600"><FileText size={16} />{file.name}</li>))}
                </ul>
                <button onClick={handleProcess} className="mt-4 w-full bg-blue-600 text-white font-bold py-3 px-4 rounded-lg hover:bg-blue-700 transition-transform active:scale-[0.99] flex items-center justify-center gap-2">
                  <BotMessageSquare size={20}/>
                  Start Analysis
                </button>
              </div>
            )}
            {status === 'error' && <p className="mt-4 text-red-600 bg-red-100 p-3 rounded-md font-medium border border-red-200">{errorMessage}</p>}
          </div>
        );
    }
  };

  return (
    <main className="flex min-h-screen w-full items-center justify-center bg-slate-100 p-4 sm:p-8">
      {renderContent()}
    </main>
  );
}