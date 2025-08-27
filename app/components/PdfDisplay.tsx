'use client';

import { useState } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import { ChevronLeft, ChevronRight } from 'lucide-react';

// --- CORRECTED CSS IMPORTS ---
// This path is correct for recent versions of react-pdf
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';
// -----------------------------

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString();

interface PdfDisplayProps {
  file: File;
}

export default function PdfDisplay({ file }: PdfDisplayProps) {
  const [numPages, setNumPages] = useState<number>(0);
  const [pageNumber, setPageNumber] = useState<number>(1);

  const onDocumentLoadSuccess = ({ numPages }: { numPages: number }) => {
    setNumPages(numPages);
    setPageNumber(1);
  };

  const changePage = (offset: number) => {
    setPageNumber(prev => Math.min(Math.max(prev + offset, 1), numPages));
  };
  
  return (
    <div className="flex flex-col items-center">
      <Document file={file} key={file.name} onLoadSuccess={onDocumentLoadSuccess}>
        <Page pageNumber={pageNumber} />
      </Document>
      <div className="flex items-center gap-4 mt-4 p-2 bg-white rounded-full border shadow-sm">
        <button onClick={() => changePage(-1)} disabled={pageNumber <= 1} className="disabled:opacity-50">
          <ChevronLeft />
        </button>
        <span>Page {pageNumber} of {numPages}</span>
        <button onClick={() => changePage(1)} disabled={pageNumber >= numPages} className="disabled:opacity-50">
          <ChevronRight />
        </button>
      </div>
    </div>
  );
}