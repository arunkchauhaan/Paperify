import React, { useState, useEffect, useRef } from "react";
import * as pdfjsLib from "pdfjs-dist";
import { 
  FileText, 
  ChevronLeft, 
  ChevronRight, 
  ZoomIn, 
  ZoomOut, 
  Eye, 
  Layers, 
  Sparkles, 
  AlertCircle,
  Maximize2
} from "lucide-react";
import { UploadedFile } from "../types";

// Setup pdf.worker cleanly matching pdfjs-dist 5.x version
try {
  pdfjsLib.GlobalWorkerOptions.workerSrc = "https://unpkg.com/pdfjs-dist@5.7.284/build/pdf.worker.min.mjs";
} catch (e) {
  console.warn("Failed to set PDF worker path locally:", e);
}

interface DocumentPreviewerProps {
  files: UploadedFile[];
}

export default function DocumentPreviewer({ files }: DocumentPreviewerProps) {
  if (files.length === 0) return null;

  const [activeFileIndex, setActiveFileIndex] = useState(0);
  const activeFile = files[activeFileIndex] || files[0];

  // PDF Page state
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [zoomScale, setZoomScale] = useState(1.0);
  const [isRendering, setIsRendering] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const renderTaskRef = useRef<any>(null);

  // Sync index boundary when file list size changes
  useEffect(() => {
    if (activeFileIndex >= files.length) {
      setActiveFileIndex(0);
    }
    setCurrentPage(1);
    setZoomScale(1.0);
  }, [files, activeFileIndex]);

  // Handle PDF parsing and rendering
  useEffect(() => {
    let active = true;
    let localRenderTask: any = null;

    const renderPDFPage = async () => {
      if (!activeFile) return;

      const isPdfValue = activeFile.name.toLowerCase().endsWith(".pdf");
      if (!isPdfValue) {
        // Not a PDF (must be an image or some other supported file type), skip pdfjs-dist rendering
        return;
      }

      setIsRendering(true);
      setRenderError(null);

      try {
        // Safe cloned slice of array buffer to prevent the underlying worker thread from detaching the source buffer
        const clonedBuffer = activeFile.arrayBuffer.slice(0);
        const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(clonedBuffer) });
        const pdfDoc = await loadingTask.promise;
        
        if (!active) return;
        setTotalPages(pdfDoc.numPages);
        
        // Safety bound check
        const targetPage = Math.min(Math.max(1, currentPage), pdfDoc.numPages);
        const page = await pdfDoc.getPage(targetPage);
        
        if (!active) return;
        const canvas = canvasRef.current;
        if (!canvas) return;

        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        // Determine correct responsive layout scaling
        const maxContainerWidth = Math.min(window.innerWidth - 64, 600);
        let standardViewport = page.getViewport({ scale: 1.0 });
        
        // Calculate dynamic scaling ratio to fit comfortably inside the center preview window
        const fitRatio = maxContainerWidth / standardViewport.width;
        const responsiveScale = fitRatio > 1.2 ? 1.2 : fitRatio;
        const finalScale = responsiveScale * zoomScale;

        const viewport = page.getViewport({ scale: finalScale });
        
        // High-DPI screen adjustments
        const devicePixelRatio = window.devicePixelRatio || 1;
        canvas.width = viewport.width * devicePixelRatio;
        canvas.height = viewport.height * devicePixelRatio;
        
        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;

        ctx.scale(devicePixelRatio, devicePixelRatio);

        if (!active) return;

        // Cancel and await any existing rendering tasks to avoid memory leaks or overlapping draws
        if (renderTaskRef.current) {
          try {
            renderTaskRef.current.cancel();
            await renderTaskRef.current.promise.catch(() => {});
          } catch (e) {
            // ignore already completed cancel errors
          }
          renderTaskRef.current = null;
        }

        if (!active) return;

        // Perform async page drawing
        const renderContext = {
          canvasContext: ctx,
          viewport: viewport,
          canvas: canvas,
        };

        localRenderTask = page.render(renderContext);
        renderTaskRef.current = localRenderTask;
        
        await localRenderTask.promise;
        if (active) {
          setIsRendering(false);
        }
      } catch (err: any) {
        if (err.name === "RenderingCancelledException" || !active) {
          // Normal clean cancellation during updates, ignore
          return;
        }
        console.error("In-browser PDF rendering failed:", err);
        setRenderError("PDF preview failed to build. Direct vector fallback layout will display instead.");
        setIsRendering(false);
      }
    };

    renderPDFPage();

    return () => {
      active = false;
      if (localRenderTask) {
        try {
          localRenderTask.cancel();
        } catch (e) {}
      }
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch (e) {}
      }
    };
  }, [activeFile, currentPage, zoomScale]);

  // Helper to resolve an safe object URL for Images
  const getImageUrl = () => {
    if (!activeFile) return "";
    try {
      return URL.createObjectURL(activeFile.file);
    } catch (e) {
      return "";
    }
  };

  const isPdf = activeFile ? activeFile.name.toLowerCase().endsWith(".pdf") : false;

  return (
    <div className="bg-white rounded-2xl border border-gray-150 p-5 md:p-6 shadow-[0_2px_12px_rgba(0,0,0,0.03)] space-y-4 animate-fade-in" id="live-file-previewer-panel">
      
      {/* File Select Tab Strip header for multi-uploaded files */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 pb-3">
        <div className="flex items-center space-x-2">
          <Eye className="w-4 h-4 text-red-500 animate-pulse" />
          <h4 className="font-sans font-bold text-gray-900 text-sm">Interactive Live Document Desk</h4>
        </div>

        {/* Multi-file tabs selector */}
        {files.length > 1 && (
          <div className="flex items-center gap-1.5 overflow-x-auto py-1 scrollbar-none max-w-full sm:max-w-md">
            {files.map((f, index) => (
              <button
                key={f.id}
                onClick={() => {
                  setActiveFileIndex(index);
                  setCurrentPage(1);
                }}
                className={`px-3 py-1 text-[10px] font-semibold rounded-full border transition-all truncate max-w-[120px] cursor-pointer ${
                  activeFileIndex === index
                    ? "bg-red-50 text-red-600 border-red-200"
                    : "bg-gray-50 text-gray-505 border-gray-200 hover:bg-gray-100"
                }`}
                title={f.name}
              >
                {f.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main Preview Deck Area */}
      <div className="bg-slate-50 border border-slate-150 rounded-xl p-4 md:p-6 flex flex-col items-center justify-center min-h-[300px] relative overflow-hidden group shadow-inner">
        
        {/* Loading / Processing Spinner Indicator */}
        {isRendering && (
          <div className="absolute inset-0 bg-slate-50/70 backdrop-blur-xs flex items-center justify-center z-10 animate-fade-in">
            <div className="flex flex-col items-center space-y-2">
              <div className="w-8 h-8 border-3 border-red-500/20 border-t-red-600 rounded-full animate-spin" />
              <span className="text-[10px] font-mono text-slate-500 font-bold tracking-wider">RENDERING PREVIEW...</span>
            </div>
          </div>
        )}

        {/* Live File Preview Display Box */}
        {isPdf ? (
          /* PDF Page Visual Deck (Canvas API) */
          renderError ? (
            <div className="text-center p-6 space-y-3 max-w-sm">
              <div className="p-2 bg-rose-50 rounded-full inline-block text-rose-500">
                <AlertCircle className="w-6 h-6" />
              </div>
              <p className="text-xs text-slate-500 font-medium">{renderError}</p>
              <div className="bg-white p-3.5 rounded-lg border border-slate-200 text-left font-mono text-[9px] space-y-1">
                <div className="font-bold text-slate-800 truncate">File: {activeFile.name}</div>
                <div>Status: Offline Decoded Preview</div>
                <div>Pages Count: {activeFile.pageCount || 1} pages</div>
              </div>
            </div>
          ) : (
            <div className="overflow-auto max-w-full max-h-[460px] p-2 bg-white rounded-lg shadow-sm border border-slate-200 flex justify-center items-center scrollbar-thin transition-transform select-none">
              <canvas 
                ref={canvasRef} 
                className="max-w-full h-auto object-contain rounded drop-shadow-sm" 
              />
            </div>
          )
        ) : (
          /* Native Image Display frame */
          <div className="max-w-full max-h-[420px] overflow-hidden rounded-lg bg-white border border-slate-200 p-2 shadow-sm transition-transform duration-200 hover:scale-[1.005]">
            <img
              src={getImageUrl()}
              alt="Uploaded Visual Asset"
              className="max-w-full h-auto max-h-[380px] object-contain mx-auto"
              referrerPolicy="no-referrer"
              style={{ transform: `scale(${zoomScale})` }}
            />
          </div>
        )}

        {/* Interactive Floating Quick Tool Overlay */}
        <div className="absolute top-3 right-3 flex items-center bg-white/90 backdrop-blur-xs border border-slate-150 rounded-lg p-1 shadow-sm opacity-0 group-hover:opacity-100 transition-opacity duration-200">
          <button
            onClick={() => setZoomScale(z => Math.max(0.5, z - 0.1))}
            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded transition-all cursor-pointer"
            title="Zoom Out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="text-[9px] font-mono font-bold px-1.5 text-slate-600">
            {Math.round(zoomScale * 100)}%
          </span>
          <button
            onClick={() => setZoomScale(z => Math.min(2.0, z + 0.1))}
            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded transition-all cursor-pointer"
            title="Zoom In"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Dynamic Watermark Stamp Overlay preview helper for protect/watermark actions */}
        {!isRendering && !renderError && isPdf && (
          <div className="absolute bottom-2 left-2 bg-slate-900/60 backdrop-blur-xs text-[9px] font-mono font-bold text-white px-2 py-0.5 rounded flex items-center space-x-1 select-none pointer-events-none">
            <Layers className="w-3 h-3 text-red-400" />
            <span>Real-time Vector Layer Map</span>
          </div>
        )}
      </div>

      {/* Preview Controls Panel Footer */}
      {isPdf && totalPages > 1 && (
        <div className="pt-2 border-t border-gray-100 flex items-center justify-between bg-white text-xs">
          <button
            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
            disabled={currentPage <= 1 || isRendering}
            className="px-3 py-1.5 bg-gray-50 hover:bg-gray-100 border border-gray-200 hover:border-gray-300 rounded-lg font-bold text-gray-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-all flex items-center space-x-1"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Prev Page</span>
          </button>

          <span className="font-mono text-xs font-bold text-gray-700">
            Page <span className="text-red-650 font-sans font-extrabold">{currentPage}</span> of {totalPages}
          </span>

          <button
            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
            disabled={currentPage >= totalPages || isRendering}
            className="px-3 py-1.5 bg-gray-50 hover:bg-gray-100 border border-gray-200 hover:border-gray-300 rounded-lg font-bold text-gray-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-all flex items-center space-x-1"
          >
            <span>Next Page</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Asset Specifications Row */}
      <div className="bg-slate-50 rounded-xl p-3 border border-slate-150 flex items-center justify-between text-[10px] font-mono text-slate-500">
        <div className="flex items-center space-x-2 truncate">
          <FileText className="w-3.5 h-3.5 text-slate-400" />
          <span className="font-semibold text-slate-700 truncate">{activeFile.name}</span>
        </div>
        <div className="flex items-center space-x-3 text-right font-bold shrink-0">
          <span>{(activeFile.size / 1024).toFixed(1)} KB</span>
          <span className="text-red-650">● Status: Active Desk Context</span>
        </div>
      </div>

    </div>
  );
}
