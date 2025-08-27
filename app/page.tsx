'use client';

import { useCallback, useState, useEffect } from 'react';
import { useDropzone } from 'react-dropzone';
import dynamic from 'next/dynamic'; // Import dynamic
import { UploadCloud, FileText, Loader, BotMessageSquare } from 'lucide-react';

// --- Dynamically import the PDF viewer component with SSR disabled ---
const PdfDisplay = dynamic(() => import('./components/PdfDisplay'), { 
  ssr: false,
  loading: () => <p>Loading PDF viewer...</p>
});


// --- Type Definitions ---
type AppStatus = 'idle' | 'uploading' | 'uploaded' | 'processing' | 'complete' | 'error';

interface ResultData {
  summary: any;
  [key: string]: any;
}

// --- Main Component ---
export default function DocumentParserPage() {
  // --- State Management (no changes here) ---
  const [files, setFiles] = useState<File[]>([]);
  const [status, setStatus] = useState<AppStatus>('idle');
  const [jobId, setJobId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string>('');
  
  const [results, setResults] = useState<ResultData | null>(null);
  const [selectedDoc, setSelectedDoc] = useState<File | null>(null);
  const [selectedJsonView, setSelectedJsonView] = useState<'summary' | 'document'>('document');

  // --- API Handlers and Effects (no changes here) ---
  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    setFiles(acceptedFiles);
    setStatus('uploading');
    setErrorMessage('');

    const formData = new FormData();
    acceptedFiles.forEach(file => {
      formData.append('files', file);
    });

    try {
      const response = await fetch('http://localhost:8000/upload-documents/', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) throw new Error('File upload failed.');
      
      const data = await response.json();
      console.log('Upload successful:', data);
      setStatus('uploaded');
    } catch (error) {
      console.error(error);
      setErrorMessage('Upload failed. Please ensure the backend is running and reachable.');
      setStatus('error');
    }
  }, []);

  const handleProcess = async () => {
    setStatus('processing');
    setErrorMessage('');
    try {
      const response = await fetch('http://localhost:8000/process-documents/', {
        method: 'POST',
      });
      if (!response.ok) throw new Error('Failed to start processing.');
      
      const data = await response.json();
      setJobId(data.job_id);
    } catch (error) {
      console.error(error);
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
      } catch (error) {
        console.error('Polling error:', error);
      }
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
      console.error('Failed to fetch results:', error);
      setErrorMessage('Could not retrieve processing results.');
      setStatus('error');
    }
  };
  
  // --- UI Components ---
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/pdf': ['.pdf'] },
  });

  const renderContent = () => {
    switch (status) {
      case 'processing':
        return (
          <div className="text-center">
            <Loader className="h-12 w-12 mx-auto animate-spin text-blue-500 mb-4" />
            <h2 className="text-2xl font-semibold">Processing Documents...</h2>
            <p className="text-slate-500 mt-2">This may take a few moments. We're analyzing your files.</p>
          </div>
        );

      case 'complete':
        return (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 h-full w-full">
            {/* Left Panel: Document Viewer */}
            <div className="flex flex-col h-full bg-slate-50 rounded-lg border">
              <div className="p-4 border-b bg-white rounded-t-lg">
                <label htmlFor="doc-selector" className="block text-sm font-medium text-slate-700 mb-2">
                  Select Document to Preview
                </label>
                <select
                  id="doc-selector"
                  className="w-full p-2 border rounded-md"
                  value={selectedDoc?.name || ''}
                  onChange={(e) => setSelectedDoc(files.find(f => f.name === e.target.value) || null)}
                >
                  {files.map(file => (
                    <option key={file.name} value={file.name}>{file.name}</option>
                  ))}
                </select>
              </div>
              <div className="flex-grow overflow-y-auto p-4">
                 {/* MODIFIED: Use the dynamically imported component */}
                {selectedDoc && <PdfDisplay file={selectedDoc} />}
              </div>
            </div>

            {/* Right Panel: JSON Viewer */}
            <div className="flex flex-col h-full bg-slate-50 rounded-lg border">
              <div className="p-4 border-b bg-white rounded-t-lg">
                 <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold">Analysis Results</h3>
                    <div className="flex gap-2">
                      <button onClick={() => setSelectedJsonView('document')} className={`px-3 py-1 rounded-md text-sm ${selectedJsonView === 'document' ? 'bg-blue-500 text-white' : 'bg-slate-200'}`}>Document JSON</button>
                      <button onClick={() => setSelectedJsonView('summary')} className={`px-3 py-1 rounded-md text-sm ${selectedJsonView === 'summary' ? 'bg-blue-500 text-white' : 'bg-slate-200'}`}>Summary JSON</button>
                    </div>
                 </div>
              </div>
              <div className="flex-grow overflow-y-auto font-mono text-sm p-4 bg-gray-800 text-green-400 rounded-b-lg">
                <pre>
                  <code>
                    {selectedJsonView === 'summary' 
                      ? JSON.stringify(results?.summary, null, 2)
                      : JSON.stringify(results?.[selectedDoc?.name || ''], null, 2)
                    }
                  </code>
                </pre>
              </div>
            </div>
          </div>
        );
      
      case 'idle':
      case 'uploading':
      case 'uploaded':
      case 'error':
      default:
        // This part remains unchanged
        return (
          <div className="w-full max-w-2xl text-center">
            <div {...getRootProps()} className={`p-10 border-2 border-dashed rounded-xl cursor-pointer transition-colors ${isDragActive ? 'border-blue-500 bg-blue-50' : 'border-slate-300 hover:border-blue-400'}`}>
              <input {...getInputProps()} />
              <UploadCloud className="h-16 w-16 mx-auto text-slate-400 mb-4" />
              <h2 className="text-2xl font-semibold">Drag & Drop Your PDFs Here</h2>
              <p className="text-slate-500 mt-2">or click to select files</p>
            </div>
            
            {status === 'uploading' && <p className="mt-4 text-blue-600">Uploading...</p>}
            
            {files.length > 0 && status === 'uploaded' && (
              <div className="mt-6 text-left">
                <h3 className="font-semibold text-lg">Ready to Process:</h3>
                <ul className="list-disc list-inside bg-slate-100 p-4 rounded-md mt-2">
                  {files.map(file => (
                    <li key={file.name} className="flex items-center gap-2"><FileText size={16} />{file.name}</li>
                  ))}
                </ul>
                <button onClick={handleProcess} className="mt-4 w-full bg-blue-600 text-white font-bold py-3 px-4 rounded-lg hover:bg-blue-700 transition-colors flex items-center justify-center gap-2">
                  <BotMessageSquare size={20}/>
                  Start Analysis
                </button>
              </div>
            )}

            {status === 'error' && <p className="mt-4 text-red-600 bg-red-100 p-3 rounded-md">{errorMessage}</p>}
          </div>
        );
    }
  };

  return (
    <main className="flex min-h-screen w-full items-center justify-center bg-slate-100 p-8">
      {renderContent()}
    </main>
  );
}