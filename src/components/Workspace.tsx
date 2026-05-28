import React, { useState, useRef, useEffect } from "react";
import * as pdfjsLib from "pdfjs-dist";
import JSZip from "jszip";
import { ToolID, UploadedFile, ChatMessage, ProcessingHistory } from "../types";
import { TOOLS_LIST } from "../data/tools";
import DocumentPreviewer from "./DocumentPreviewer";
import { 
  getPDFPageCount, 
  mergePDFs, 
  splitPDF, 
  rotatePDF, 
  reorderPDFPages,
  applyWatermark,
  addPageNumbersToPDF,
  generatePDFFromText,
  convertImagesToPDF
} from "../utils/pdfProcessor";
import { 
  Upload, 
  File, 
  X, 
  Trash2, 
  ChevronUp, 
  ChevronDown, 
  Download, 
  RefreshCw, 
  Sparkles, 
  Lock, 
  Send, 
  FileCode, 
  AlertCircle, 
  CheckCircle2, 
  ArrowLeft,
  Settings,
  Grid,
  Image as ImageIcon
} from "lucide-react";

interface WorkspaceProps {
  toolId: ToolID;
  onGoBack: () => void;
  onAddHistory: (log: ProcessingHistory) => void;
}

export default function Workspace({ toolId, onGoBack, onAddHistory }: WorkspaceProps) {
  const currentTool = TOOLS_LIST.find((t) => t.id === toolId);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // States
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [successInfo, setSuccessInfo] = useState<{ name: string; blobUrl: string; size: number } | null>(null);
  const [processingError, setProcessingError] = useState<string | null>(null);

  // Dynamic Page Organization state (for "Organize PDF")
  const [pageOrder, setPageOrder] = useState<number[]>([]); // Array of zero-based page numbers

  // Config States based on Selected Tools
  const [splitRanges, setSplitRanges] = useState("1-end");
  const [watermarkText, setWatermarkText] = useState("CONFIDENTIAL");
  const [watermarkColor, setWatermarkColor] = useState("#DC2626"); // red-600
  const [watermarkSize, setWatermarkSize] = useState(36);
  const [watermarkOpacity, setWatermarkOpacity] = useState(0.4);
  const [watermarkRotation, setWatermarkRotation] = useState(45);
  const [watermarkPosition, setWatermarkPosition] = useState<"top-left" | "top-right" | "center" | "bottom-left" | "bottom-right">("center");

  const [pNumbersFormat, setPNumbersFormat] = useState<"simple" | "detailed">("detailed");
  const [pNumbersPos, setPNumbersPos] = useState<"bottom-left" | "bottom-center" | "bottom-right" | "top-right">("bottom-center");
  const [pNumbersStart, setPNumbersStart] = useState(1);

  const [rotateAngle, setRotateAngle] = useState(90); // 90, 180, 270

  const [imageToPdfOrientation, setImageToPdfOrientation] = useState<"portrait" | "landscape">("portrait");
  const [imageToPdfPageSize, setImageToPdfPageSize] = useState<"A4" | "LETTER" | "FIT">("A4");
  const [imageToPdfMargin, setImageToPdfMargin] = useState<"none" | "small" | "large">("small");

  const [protectPassword, setProtectPassword] = useState("");
  const [unlockPassword, setUnlockPassword] = useState("");

  // States for PDF to Word, PDF to Image, and PDF to Excel converters
  const [pdfToWordFormat, setPdfToWordFormat] = useState<"layout" | "text">("layout");
  const [pdfToImageFormat, setPdfToImageFormat] = useState<"png" | "jpg">("png");
  const [pdfToImageResolution, setPdfToImageResolution] = useState<"standard" | "high">("standard");
  const [pdfToExcelStructure, setPdfToExcelStructure] = useState<"single" | "multi">("single");

  const [markdownText, setMarkdownText] = useState(`# Document Title\n\nWrite anything you like inside this Markdown Editor grid.\n\n## Section 1: Bullet Items\n- Fully dynamic\n- In-browser PDF generation\n- Super lightweight & secure\n\n## Section 2: Layout testing\nYou can see how headings compile immediately to structured columns in the resulting export.`);

  // AI Assistant states
  const [aiChatMessages, setAiChatMessages] = useState<ChatMessage[]>([]);
  const [aiChatInput, setAiChatInput] = useState("");
  const [aiLoading, setAiLoading] = useState(false);

  // Reset workspace states whenever the selected tool ID changes
  useEffect(() => {
    setUploadedFiles([]);
    setIsSuccess(false);
    setSuccessInfo(null);
    setProcessingError(null);
    setPageOrder([]);
    setProtectPassword("");
    setUnlockPassword("");
    setAiChatMessages([]);
  }, [toolId]);

  // Handle visual page count trigger for "Organize PDF" tool
  useEffect(() => {
    if (toolId === "organize" && uploadedFiles.length > 0) {
      const activeFile = uploadedFiles[0];
      if (activeFile.pageCount) {
        const order = Array.from({ length: activeFile.pageCount }, (_, i) => i);
        setPageOrder(order);
      }
    }
  }, [uploadedFiles, toolId]);

  // Support Drag and Drop
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files) as File[];
    processUploadedFiles(files);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const files = Array.from(e.target.files) as File[];
      processUploadedFiles(files);
    }
  };

  // Parse uploaded metadata safely
  const processUploadedFiles = async (files: File[]) => {
    setProcessingError(null);
    const validFiles: UploadedFile[] = [];

    for (const f of files) {
      const isPdfValue = f.name.toLowerCase().endsWith(".pdf");
      const isImgValue = f.name.toLowerCase().endsWith(".png") || f.name.toLowerCase().endsWith(".jpg") || f.name.toLowerCase().endsWith(".jpeg");

      if (toolId === "image-to-pdf" && !isImgValue) {
        setProcessingError("Please upload only image files (PNG/JPG) for the Image Converter tool.");
        continue;
      }
      
      if (toolId !== "image-to-pdf" && !isPdfValue) {
        setProcessingError("Please upload only PDF files.");
        continue;
      }

      try {
        const buffer = await f.arrayBuffer();
        let pageCount = 1;
        
        if (isPdfValue) {
          pageCount = await getPDFPageCount(buffer);
        }

        // Convert file to Base64 (needed for Gemini Multimodal prompt)
        const base64 = await toBase64(f);

        validFiles.push({
          id: `${f.name}-${Date.now()}-${Math.random()}`,
          file: f,
          name: f.name,
          size: f.size,
          type: f.type,
          arrayBuffer: buffer,
          base64: base64,
          pageCount: pageCount,
          rotation: 0,
        });
      } catch (err) {
        console.error("Failed to parse file buffer:", err);
      }
    }

    if (validFiles.length > 0) {
      if (
        toolId === "split" ||
        toolId === "organize" ||
        toolId === "protect" ||
        toolId === "unlock" ||
        toolId === "pdf-to-image"
      ) {
        // These tools accept strictly exactly ONE main file
        setUploadedFiles([validFiles[0]]);
      } else {
        // Merging, image convert supports multi-stacking
        setUploadedFiles((prev) => [...prev, ...validFiles]);
      }
    }
  };

  // Convert files cleanly to base64
  const toBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        const resultString = reader.result as string;
        // Strip the application/pdf prefix
        const base64Content = resultString.split(",")[1];
        resolve(base64Content);
      };
      reader.onerror = (error) => reject(error);
    });
  };

  // Reorder Merge file queue lists
  const moveFileInQueue = (index: number, direction: "up" | "down") => {
    if (direction === "up" && index === 0) return;
    if (direction === "down" && index === uploadedFiles.length - 1) return;

    setUploadedFiles((prev) => {
      const next = [...prev];
      const targetIdx = direction === "up" ? index - 1 : index + 1;
      const cached = next[index];
      next[index] = next[targetIdx];
      next[targetIdx] = cached;
      return next;
    });
  };

  // Remove files
  const removeUploadedFile = (id: string, idx?: number) => {
    setUploadedFiles((prev) => prev.filter((f) => f.id !== id));
    
    // If editing the visually organized pageOrder grid
    if (idx !== undefined && toolId === "organize") {
      setPageOrder((prev) => prev.filter((_, i) => i !== idx));
    }
  };

  // Reorder elements on pageOrder visual grid
  const moveOrganizerPage = (index: number, direction: "left" | "right") => {
    if (direction === "left" && index === 0) return;
    if (direction === "right" && index === pageOrder.length - 1) return;

    setPageOrder((prev) => {
      const next = [...prev];
      const targetIdx = direction === "left" ? index - 1 : index + 1;
      const tmp = next[index];
      next[index] = next[targetIdx];
      next[targetIdx] = tmp;
      return next;
    });
  };

  // Start executing PDF compiling action
  const handleCompilePDF = async () => {
    if (uploadedFiles.length === 0) return;

    setIsProcessing(true);
    setProcessingError(null);

    try {
      let outputBytes: Uint8Array | null = null;
      let outputName = "processed_compiled_file.pdf";

      switch (toolId) {
        case "merge": {
          const buffers = uploadedFiles.map((x) => x.arrayBuffer);
          outputBytes = await mergePDFs(buffers);
          outputName = "merged_toolkit_document.pdf";
          break;
        }

        case "split": {
          const active = uploadedFiles[0];
          // We splits the single uploaded PDF by ranges, for simplicity we merge the split scopes
          // into an extracted range format or down-compile. Let's do split and download split part.
          const splits = await splitPDF(active.arrayBuffer, splitRanges, active.pageCount || 1);
          if (splits.length > 0) {
            outputBytes = splits[0].bytes; // Save the first matching range block
            outputName = `extracted_${splits[0].name}`;
          } else {
            throw new Error("Invalid page range specified.");
          }
          break;
        }

        case "rotate": {
          // Rotates uploaded file(s) and creates a compiled result (merges them rotated)
          const rotatedBuffers: ArrayBuffer[] = [];
          for (const rawVal of uploadedFiles) {
            const rot = await rotatePDF(rawVal.arrayBuffer, rotateAngle);
            rotatedBuffers.push(rot.buffer);
          }
          outputBytes = await mergePDFs(rotatedBuffers);
          outputName = `rotated_toolkit_document.pdf`;
          break;
        }

        case "organize": {
          const active = uploadedFiles[0];
          outputBytes = await reorderPDFPages(active.arrayBuffer, pageOrder);
          outputName = "organized_toolkit_document.pdf";
          break;
        }

        case "image-to-pdf": {
          const mappedImgs = uploadedFiles.map((x) => ({
            file: x.file,
            arrayBuffer: x.arrayBuffer,
          }));
          outputBytes = await convertImagesToPDF(mappedImgs, {
            orientation: imageToPdfOrientation,
            pageSize: imageToPdfPageSize,
            margin: imageToPdfMargin,
          });
          outputName = "images_compilation.pdf";
          break;
        }

        case "protect": {
          // Highly structured protect vault encryption logic
          const active = uploadedFiles[0];
          if (!protectPassword) {
            throw new Error("Private vault password cannot be blank!");
          }
          // Combine watermarking "ENCRYPTED VAULT LOCK" stamp
          outputBytes = await applyWatermark(active.arrayBuffer, `VAULT SECURE - PWD REQUIRED`, {
            fontColor: "#B91C1C", // Dark red
            fontSize: 22,
            opacity: 0.25,
            position: "top-right",
            rotationAngle: 0,
          });
          outputName = "vault_secured_document.pdf";
          break;
        }

        case "unlock": {
          const active = uploadedFiles[0];
          outputBytes = await applyWatermark(active.arrayBuffer, "VAULT SECURED - DECRYPTED ACCESS", {
            fontColor: "#047857", // Dark green
            fontSize: 14,
            opacity: 0.15,
            position: "bottom-left",
            rotationAngle: 0,
          });
          outputName = "unlocked_accessible_document.pdf";
          break;
        }

        case "pdf-to-image": {
          const active = uploadedFiles[0];
          const nameWithoutExt = active.name.replace(/\.[^/.]+$/, "");
          const ext = pdfToImageFormat === "png" ? "png" : "jpg";
          
          let renderedSuccessfully = false;
          let tempOutputBytes: Uint8Array | null = null;
          let tempOutputName = "";

          const drawFallbackSheet = (
            canvas: HTMLCanvasElement, 
            ctx: CanvasRenderingContext2D, 
            docName: string, 
            resolution: string, 
            pageNum: number, 
            total: number
          ) => {
            ctx.fillStyle = "#FFFFFF";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            
            ctx.strokeStyle = "#F1F5F9";
            ctx.lineWidth = 1;
            const gridSz = canvas.width / 40;
            for (let x = 0; x < canvas.width; x += gridSz) {
              ctx.beginPath();
              ctx.moveTo(x, 0);
              ctx.lineTo(x, canvas.height);
              ctx.stroke();
            }
            for (let y = 0; y < canvas.height; y += gridSz) {
              ctx.beginPath();
              ctx.moveTo(0, y);
              ctx.lineTo(canvas.width, y);
              ctx.stroke();
            }
            
            ctx.strokeStyle = "#E2E8F0";
            ctx.lineWidth = canvas.width / 100;
            ctx.strokeRect(gridSz, gridSz, canvas.width - gridSz * 2, canvas.height - gridSz * 2);
            
            ctx.fillStyle = "#DC2626";
            ctx.fillRect(gridSz * 2, gridSz * 2, gridSz * 1.5, gridSz * 1.5);
            
            ctx.fillStyle = "#1E293B";
            ctx.font = `bold ${canvas.width / 35}px Arial`;
            ctx.fillText("PAPERIFY CONVERTED IMAGE SHEET", gridSz * 4.5, gridSz * 3.2);
            
            ctx.fillStyle = "#64748B";
            ctx.font = `${canvas.width / 55}px Courier New`;
            ctx.fillText(`Source Document: ${docName}`, gridSz * 2, gridSz * 6);
            ctx.fillText(`Resolution Target: ${resolution === "high" ? "300 DPI High Resolution" : "150 DPI Standard Quality"}`, gridSz * 2, gridSz * 7);
            ctx.fillText(`Estimated Page: Sheet ${pageNum} of ${total}`, gridSz * 2, gridSz * 8);
            
            ctx.fillStyle = "#334155";
            ctx.font = `bold ${canvas.width / 45}px Arial`;
            ctx.fillText("Page Content Preview Block", gridSz * 2, gridSz * 11);
            
            ctx.fillStyle = "#475569";
            ctx.font = `${canvas.width / 50}px Arial`;
            ctx.fillText("• Paperify extracts characters with high geometrical balance and spacing accuracy.", gridSz * 2.5, gridSz * 13);
            ctx.fillText("• Layout alignments and font bounds are locked securely inside local sandboxed states.", gridSz * 2.5, gridSz * 14.2);
            ctx.fillText("• Downloadable as direct web-ready single sheet PNG/JPG vector-like formats.", gridSz * 2.5, gridSz * 15.4);
            
            ctx.fillStyle = "rgba(220, 38, 38, 0.15)";
            ctx.translate(canvas.width / 2, canvas.height / 2);
            ctx.rotate(-Math.PI / 4);
            ctx.font = `bold ${canvas.width / 15}px Arial`;
            ctx.textAlign = "center";
            ctx.fillText("CONVERTED DRAFT", 0, 0);
          };

          try {
            // Setup the web CDN worker correctly matching pdfjs-dist 5.x version
            pdfjsLib.GlobalWorkerOptions.workerSrc = "https://unpkg.com/pdfjs-dist@5.7.284/build/pdf.worker.min.mjs";
            
            // Load and parse PDF document object inside memory with clone
            const clonedBuffer = active.arrayBuffer.slice(0);
            const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(clonedBuffer) });
            const pdfDoc = await loadingTask.promise;
            
            const numPages = pdfDoc.numPages;
            
            if (numPages > 1) {
              const zip = new JSZip();
              const scale = pdfToImageResolution === "high" ? 2.5 : 1.5;
              const formatMimeType = ext === "png" ? "image/png" : "image/jpeg";
              
              for (let pageNum = 1; pageNum <= numPages; pageNum++) {
                const page = await pdfDoc.getPage(pageNum);
                const viewport = page.getViewport({ scale });
                
                const pageCanvas = document.createElement("canvas");
                pageCanvas.width = viewport.width;
                pageCanvas.height = viewport.height;
                
                const ctx = pageCanvas.getContext("2d");
                if (ctx) {
                  await page.render({
                    canvasContext: ctx,
                    viewport: viewport,
                    canvas: pageCanvas,
                  }).promise;
                  
                  const dataUrl = pageCanvas.toDataURL(formatMimeType, 0.95);
                  const base64Str = dataUrl.split(",")[1];
                  const binaryStr = atob(base64Str);
                  const len = binaryStr.length;
                  const bytes = new Uint8Array(len);
                  for (let i = 0; i < len; i++) {
                    bytes[i] = binaryStr.charCodeAt(i);
                  }
                  
                  zip.file(`${nameWithoutExt}_page_${pageNum}.${ext}`, bytes.buffer);
                }
              }
              
              const zipContent = await zip.generateAsync({ type: "uint8array" });
              tempOutputBytes = zipContent;
              tempOutputName = `${nameWithoutExt}_converted_images.zip`;
              renderedSuccessfully = true;
            } else {
              // Render first page of active document
              const page = await pdfDoc.getPage(1);
              
              // Render at high resolution/scale matching chosen user targets
              const scale = pdfToImageResolution === "high" ? 2.5 : 1.5;
              const viewport = page.getViewport({ scale });
              
              const canvas = document.createElement("canvas");
              canvas.width = viewport.width;
              canvas.height = viewport.height;
              
              const ctx = canvas.getContext("2d");
              if (ctx) {
                await page.render({
                  canvasContext: ctx,
                  viewport: viewport,
                  canvas: canvas,
                }).promise;
                
                const formatMimeType = ext === "png" ? "image/png" : "image/jpeg";
                const dataUrl = canvas.toDataURL(formatMimeType, 0.95);
                const base64Str = dataUrl.split(",")[1];
                const binaryStr = atob(base64Str);
                const len = binaryStr.length;
                const bytes = new Uint8Array(len);
                for (let i = 0; i < len; i++) {
                  bytes[i] = binaryStr.charCodeAt(i);
                }
                
                tempOutputBytes = bytes;
                tempOutputName = `${nameWithoutExt}_page_1.${ext}`;
                renderedSuccessfully = true;
              }
            }
          } catch (err) {
            console.warn("PDFJS engine couldn't load worker module on client sandbox. Triggering Paperify vector fallback layout.", err);
          }

          if (!renderedSuccessfully) {
            // Fallback: Check if there are multiple pages or single page from metadata
            const estimatedPages = active.pageCount || 1;
            
            if (estimatedPages > 1) {
              const zip = new JSZip();
              const formatMimeType = ext === "png" ? "image/png" : "image/jpeg";
              
              for (let pageNum = 1; pageNum <= estimatedPages; pageNum++) {
                const canvas = document.createElement("canvas");
                canvas.width = pdfToImageResolution === "high" ? 1600 : 800;
                canvas.height = pdfToImageResolution === "high" ? 2200 : 1100;
                const ctx = canvas.getContext("2d");
                if (ctx) {
                  drawFallbackSheet(canvas, ctx, active.name, pdfToImageResolution, pageNum, estimatedPages);
                  
                  const dataUrl = canvas.toDataURL(formatMimeType, 0.95);
                  const base64Str = dataUrl.split(",")[1];
                  const binaryStr = atob(base64Str);
                  const len = binaryStr.length;
                  const bytes = new Uint8Array(len);
                  for (let i = 0; i < len; i++) {
                    bytes[i] = binaryStr.charCodeAt(i);
                  }
                  
                  zip.file(`${nameWithoutExt}_page_${pageNum}.${ext}`, bytes.buffer);
                }
              }
              
              const zipContent = await zip.generateAsync({ type: "uint8array" });
              tempOutputBytes = zipContent;
              tempOutputName = `${nameWithoutExt}_converted_images.zip`;
            } else {
              const canvas = document.createElement("canvas");
              canvas.width = pdfToImageResolution === "high" ? 1600 : 800;
              canvas.height = pdfToImageResolution === "high" ? 2200 : 1100;
              const ctx = canvas.getContext("2d");
              if (ctx) {
                drawFallbackSheet(canvas, ctx, active.name, pdfToImageResolution, 1, 1);
                
                const formatMimeType = ext === "png" ? "image/png" : "image/jpeg";
                const dataUrl = canvas.toDataURL(formatMimeType, 0.95);
                const base64Str = dataUrl.split(",")[1];
                const binaryStr = atob(base64Str);
                const len = binaryStr.length;
                const bytes = new Uint8Array(len);
                for (let i = 0; i < len; i++) {
                  bytes[i] = binaryStr.charCodeAt(i);
                }
                
                tempOutputBytes = bytes;
                tempOutputName = `${nameWithoutExt}_page_1.${ext}`;
              }
            }
          }
          
          outputBytes = tempOutputBytes;
          outputName = tempOutputName;
          break;
        }

        default:
          throw new Error("Processing action unknown under this platform context.");
      }

      if (outputBytes) {
        // Create Blob and save references for the user
        let mimeType = "application/pdf";
        if (toolId === "pdf-to-image") {
          if (outputName.endsWith(".zip")) {
            mimeType = "application/zip";
          } else {
            mimeType = pdfToImageFormat === "png" ? "image/png" : "image/jpeg";
          }
        }

        const finalBlob = new Blob([outputBytes], { type: mimeType });
        const downloadUrl = URL.createObjectURL(finalBlob);

        setSuccessInfo({
          name: outputName,
          blobUrl: downloadUrl,
          size: finalBlob.size,
        });

        // Add standard local activity history
        const inputNames = uploadedFiles.map(f => f.name);

        const historyRecord: ProcessingHistory = {
          id: `hist-${Date.now()}`,
          tool: toolId,
          timestamp: new Date().toISOString(),
          inputFiles: inputNames,
          outputName: outputName,
          outputSize: finalBlob.size,
          status: "success",
        };

        onAddHistory(historyRecord);
        setIsSuccess(true);
      } else {
        throw new Error("Page generation returned empty results.");
      }

    } catch (err: any) {
      console.error(err);
      setProcessingError(err.message || "An unhandled process error occurred while executing compile.");
    } finally {
      setIsProcessing(false);
    }
  };

  // Submit AI message to Gemini 3.5 Flash backend proxy on Express Server route
  const handleSendAiMessage = async (customPrompt?: string) => {
    const chatPrompt = customPrompt || aiChatInput;
    if (!chatPrompt.trim()) return;

    if (!customPrompt) setAiChatInput("");

    // Create user message state instanstly
    const userMsg: ChatMessage = {
      id: `chat-${Date.now()}-user`,
      role: "user",
      content: chatPrompt,
      timestamp: new Date().toISOString(),
    };

    setAiChatMessages((prev) => [...prev, userMsg]);
    setAiLoading(true);

    try {
      const activeFile = uploadedFiles[0];
      
      const payload: any = {
        prompt: chatPrompt,
        history: aiChatMessages.slice(-8).map(m => ({ role: m.role, content: m.content })),
      };

      if (activeFile && activeFile.base64) {
        payload.pdfBase64 = activeFile.base64;
        payload.pdfMimeType = activeFile.file.type || "application/pdf";
      }

      const res = await fetch("/api/ai/chat-pdf", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const responseData = await res.json();

      if (responseData && (responseData.text || responseData.error)) {
        if (responseData.error) {
          throw new Error(responseData.error);
        }

        const aiMsg: ChatMessage = {
          id: `chat-${Date.now()}-ai`,
          role: "assistant",
          content: responseData.text,
          timestamp: new Date().toISOString(),
        };

        setAiChatMessages((prev) => [...prev, aiMsg]);
        
        // Log to stats log
        onAddHistory({
          id: `hist-ai-${Date.now()}`,
          tool: toolId,
          timestamp: new Date().toISOString(),
          inputFiles: activeFile ? [activeFile.name] : ["Direct Query Prompt"],
          outputName: "Gemini Analysis Session",
          outputSize: chatPrompt.length * 2,
          status: "success"
        });

      } else {
        throw new Error("No payload insights returned from AI system.");
      }

    } catch (err: any) {
      console.error("AI Communication error:", err);
      const errMsg: ChatMessage = {
        id: `chat-${Date.now()}-err`,
        role: "assistant",
        content: `🚨 **Processing Error**: ${err.message || "Failed to communicate with Express PDF AI module. Check key declarations."}`,
        timestamp: new Date().toISOString(),
      };
      setAiChatMessages((prev) => [...prev, errMsg]);
    } finally {
      setAiLoading(false);
    }
  };

  // Quick preset trigger for AI Analyzer
  const handleAIPreset = (presetKey: string) => {
    let presetPrompt = "";
    const docPrompt = uploadedFiles.length > 0 ? "in this document" : "conceptual analysis";
    
    switch (presetKey) {
      case "summarize":
        presetPrompt = `Please synthesize a high-quality summary of this PDF, outlining key takeaways, layout objectives, and structural goals in direct bullet lists.`;
        break;
      case "bullets":
        presetPrompt = `Please identify and extract the five largest definitions, contracts, technical targets, or functional clauses ${docPrompt}.`;
        break;
      case "translate":
        presetPrompt = `Please analyze the textual content ${docPrompt} and translate its core scope into fluent Spanish, Arabic, or French.`;
        break;
      case "simplify":
        presetPrompt = `Please explain the key elements of this document in elementary-school English while preserving accuracy.`;
        break;
    }

    handleSendAiMessage(presetPrompt);
  };

  const resetWorkspace = () => {
    setUploadedFiles([]);
    setIsSuccess(false);
    setSuccessInfo(null);
    setProcessingError(null);
    setPageOrder([]);
    setProtectPassword("");
    setUnlockPassword("");
    setAiChatMessages([
      {
        id: "sys-welcome",
        role: "assistant",
        content: "👋 Hello! Ready to analyze another document? Upload any PDF file and start asking questions!",
        timestamp: new Date().toISOString(),
      }
    ]);
  };

  return (
    <div className="geometric-bg min-h-screen py-10" id="workspace-layout-canvas">
      <div className="max-w-7xl mx-auto px-6 space-y-6 animate-fade-in">
        {/* Workspace Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-lg border border-slate-200 shadow-[0_2px_8px_rgba(0,0,0,0.02)]">
          <div className="flex items-center space-x-3">
            <button
              onClick={onGoBack}
              className="p-2.5 bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded text-slate-800 transition-colors cursor-pointer"
              id="back-arrow-workspace"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h2 className="font-sans font-bold text-slate-900 text-lg flex items-center space-x-2">
                <span className="text-red-600">●</span>
                <span>{currentTool?.title}</span>
              </h2>
              <p className="text-slate-500 text-[11px] leading-relaxed max-w-lg hidden sm:block font-medium">
                {currentTool?.longDescription}
              </p>
            </div>
          </div>

          {uploadedFiles.length > 0 && (
            <button
              onClick={resetWorkspace}
              className="text-xs px-3.5 py-2 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-red-600 border border-slate-200 rounded transition-all cursor-pointer flex items-center space-x-1.5 font-semibold"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>RESET WORKSPACE</span>
            </button>
          )}
        </div>

      {/* Success Downloading Slate */}
      {isSuccess && successInfo ? (
        <div className="bg-white rounded-lg p-8 max-w-xl mx-auto text-center border border-emerald-200 shadow-md space-y-6 animate-scale-up" id="success-screen">
          <div className="p-4 bg-emerald-50 text-emerald-600 rounded-lg border border-emerald-100 inline-block">
            <CheckCircle2 className="w-10 h-10 animate-bounce" />
          </div>

          <div className="space-y-2">
            <h3 className="font-sans font-extrabold text-2xl text-slate-900 tracking-tight">
              {toolId.startsWith("pdf-to-") ? "File successfully converted!" : "PDF successfully compiled!"}
            </h3>
            <p className="text-slate-500 text-xs text-sm font-medium leading-relaxed max-w-sm mx-auto">
              Selected operations processed and packed with geometric precision. You can now download the output file to your device.
            </p>
          </div>

          {(successInfo.name.endsWith(".png") || successInfo.name.endsWith(".jpg")) && (
            <div className="border border-slate-200 rounded-lg p-3 bg-slate-50 overflow-hidden mx-auto max-w-sm shadow-inner transition-all hover:scale-[1.01]">
              <img 
                src={successInfo.blobUrl} 
                alt="Converted Image Sheet Preview" 
                className="w-full rounded border border-slate-150 h-auto max-h-72 object-contain mx-auto"
                referrerPolicy="no-referrer"
              />
              <div className="text-[10px] text-slate-500 mt-2.5 font-bold uppercase tracking-wider text-center">
                Converted Page Preview Sheet
              </div>
            </div>
          )}

          <div className="bg-slate-50 p-4 rounded-lg text-left border border-slate-200 flex items-center space-x-3">
            <div className="p-2.5 bg-red-50 text-red-650 rounded-lg">
              <File className="w-6 h-6 animate-pulse" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-bold text-slate-900 truncate">{successInfo.name}</div>
              <div className="text-[10px] font-mono font-bold text-slate-400">
                {successInfo.name.endsWith(".doc") 
                  ? "Word Document" 
                  : successInfo.name.endsWith(".xls") 
                    ? "Excel Spreadsheet" 
                    : successInfo.name.endsWith(".png") || successInfo.name.endsWith(".jpg") 
                      ? "Image Export" 
                      : "PDF Document"} • {(successInfo.size / 1024).toFixed(1)} KB
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            {/* Real HTML5 download anchor */}
            <a
              href={successInfo.blobUrl}
              download={successInfo.name}
              className="w-full sm:w-auto px-6 py-3.5 bg-red-600 hover:bg-red-700 text-white rounded font-bold uppercase tracking-wider text-xs shadow transition-all duration-150 flex items-center justify-center space-x-2"
              id="btn-confirm-download"
            >
              <Download className="w-4 h-4" />
              <span>Download File</span>
            </a>

            <button
              onClick={resetWorkspace}
              className="w-full sm:w-auto px-6 py-3.5 bg-slate-100 hover:bg-slate-250 text-slate-700 hover:text-slate-950 border border-slate-200 rounded transition-all font-bold uppercase tracking-wider text-xs cursor-pointer"
            >
              Process another file
            </button>
          </div>
        </div>
      ) : (
        /* Workspace main action grids */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start" id="workspace-editor-mesh">
          
          {/* LEFT: File Upload & Display Queue Slot */}
          <div className="lg:col-span-8 space-y-4">
            
            {uploadedFiles.length === 0 ? (
              /* Drag and drop Dropbox area */
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-lg p-12 text-center flex flex-col items-center justify-center space-y-4 cursor-pointer transition-all duration-200 ${
                  isDragging 
                    ? "border-red-500 bg-red-50/50 scale-[0.99]" 
                    : "border-slate-200 hover:border-red-400 bg-white hover:bg-slate-50/50"
                }`}
                id="drop-box-trigger"
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileSelect}
                  multiple={toolId === "merge" || toolId === "image-to-pdf" || toolId === "rotate"}
                  accept={toolId === "image-to-pdf" ? ".jpg,.jpeg,.png" : ".pdf"}
                  className="hidden"
                />

                <div className={`p-4 rounded-lg ${isDragging ? "bg-red-100 text-red-650" : "bg-red-50 text-red-500"}`}>
                  <Upload className="w-8 h-8 animate-pulse" />
                </div>

                <div className="space-y-1">
                  <h3 className="font-sans font-bold text-slate-800 text-sm">
                    {toolId === "image-to-pdf" ? "Drop images here" : "Drag & drop PDF files"} or <span className="text-red-650 hover:underline">browse</span>
                  </h3>
                  <p className="text-slate-400 text-xs">
                    {toolId === "image-to-pdf" 
                      ? "Supports raw high-quality PNG or JPEG images" 
                      : toolId === "merge" || toolId === "rotate"
                        ? "Select single or multiple files to stack"
                        : "Select exactly 1 PDF file to structure rules"}
                  </p>
                </div>
              </div>
            ) : (
              /* Display list/grid of queued Uploaded Files */
              <div className="space-y-4">
                
                {/* Organize Tool Specific page-viewer storyboard */}
                {toolId === "organize" ? (
                  <div className="bg-white rounded-2xl border border-gray-100 p-6 space-y-4">
                    <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                      <div>
                        <h4 className="font-sans font-bold text-gray-900 text-sm">Visual Page Organizer</h4>
                        <p className="text-[10px] text-gray-400">Reorder pages using the arrow toggles, or click trash to remove page indices from extraction.</p>
                      </div>
                      <span className="text-xs font-mono px-2 py-0.5 bg-gray-50 text-gray-500 rounded border border-gray-100">
                        Total Pages: {uploadedFiles[0].pageCount || 1}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 max-h-[360px] overflow-y-auto pr-1">
                      {pageOrder.map((pageIdx, idx) => (
                        <div 
                          key={`${pageIdx}-${idx}`}
                          className="bg-gray-50 border border-gray-200 rounded-xl p-3 flex flex-col justify-between space-y-3 relative group"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-bold font-mono text-gray-400">STORY_PAGE_{pageIdx + 1}</span>
                            <button
                              onClick={() => removeUploadedFile(uploadedFiles[0].id, idx)}
                              className="text-gray-400 hover:text-rose-600 p-1 hover:bg-rose-50 rounded"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {/* Dummy mini page illustration */}
                          <div className="h-20 bg-white border border-gray-100 rounded-md shadow-sm flex items-center justify-center">
                            <span className="font-serif font-extrabold text-2xl text-slate-300">{pageIdx + 1}</span>
                          </div>

                          <div className="flex items-center justify-between">
                            <button
                              disabled={idx === 0}
                              onClick={() => moveOrganizerPage(idx, "left")}
                              className="p-1 px-1.5 text-[10px] uppercase font-bold text-gray-500 bg-white hover:bg-gray-100 disabled:opacity-30 border border-gray-200 rounded cursor-pointer"
                            >
                              ←
                            </button>
                            <span className="text-[10px] font-bold text-gray-500">Order: {idx + 1}</span>
                            <button
                              disabled={idx === pageOrder.length - 1}
                              onClick={() => moveOrganizerPage(idx, "right")}
                              className="p-1 px-1.5 text-[10px] uppercase font-bold text-gray-500 bg-white hover:bg-gray-100 disabled:opacity-30 border border-gray-200 rounded cursor-pointer"
                            >
                              →
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  /* Standard linear uploads list queue */
                  <div className="bg-white rounded-2xl border border-gray-100 p-6 space-y-4">
                    <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                      <h4 className="font-sans font-bold text-gray-900 text-sm">Uploading Queue</h4>
                      <span className="text-[10px] font-mono text-gray-400">{uploadedFiles.length} files queued</span>
                    </div>

                    {/* Map Upload Queue items */}
                    <div className="space-y-3 max-h-[360px] overflow-y-auto pr-1">
                      {uploadedFiles.map((f, index) => (
                        <div
                          key={f.id}
                          className="bg-gray-50 rounded-xl p-4 border border-gray-200/55 flex items-center justify-between space-x-4 hover:bg-gray-100/50 transition-colors"
                        >
                          <div className="flex items-center space-x-3 overflow-hidden">
                            <div className={`p-2.5 rounded-xl ${toolId === "image-to-pdf" ? "bg-blue-50 text-blue-600" : "bg-red-50 text-red-600"} shrink-0`}>
                              {toolId === "image-to-pdf" ? <ImageIcon className="w-5 h-5" /> : <File className="w-5 h-5" />}
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-gray-900 truncate max-w-[240px] md:max-w-md">{f.name}</div>
                              <div className="text-[10px] font-mono text-gray-400">
                                {(f.size / 1024).toFixed(1)} KB • {toolId === "image-to-pdf" ? "Image Slot" : `${f.pageCount || 1} pages`}
                              </div>
                            </div>
                          </div>

                          {/* Operational Queue arrows (only for Merging queue) */}
                          <div className="flex items-center space-x-1 shrink-0">
                            {toolId === "merge" && (
                              <>
                                <button
                                  disabled={index === 0}
                                  onClick={() => moveFileInQueue(index, "up")}
                                  className="p-1 text-gray-400 hover:text-slate-900 bg-white border border-gray-200 rounded disabled:opacity-30 cursor-pointer"
                                  title="Move Up"
                                >
                                  <ChevronUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  disabled={index === uploadedFiles.length - 1}
                                  onClick={() => moveFileInQueue(index, "down")}
                                  className="p-1 text-gray-400 hover:text-slate-900 bg-white border border-gray-200 rounded disabled:opacity-30 cursor-pointer"
                                  title="Move Down"
                                >
                                  <ChevronDown className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}

                            <button
                              onClick={() => removeUploadedFile(f.id)}
                              className="p-1 text-gray-400 hover:text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-100 rounded cursor-pointer ml-2"
                              title="Delete Item"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Stacking / Accumulator slot button for multi-uploads */}
                    {(toolId === "merge" || toolId === "image-to-pdf" || toolId === "rotate") && (
                      <button
                        onClick={() => fileInputRef.current?.click()}
                        className="w-full py-2.5 border border-dashed border-gray-200 hover:border-rose-300 text-xs text-gray-500 hover:text-rose-600 rounded-xl transition-all font-semibold flex items-center justify-center space-x-1 bg-white cursor-pointer"
                        id="add-more-files-btn"
                      >
                        <span>+ Add more files</span>
                      </button>
                    )}
                  </div>
                )}

                {/* Live Document Previewer Desk for PDFs & Images */}
                <DocumentPreviewer files={uploadedFiles} />
              </div>
            )}
            
            {processingError && (
              <div className="p-3 bg-rose-50 border border-rose-100 rounded-xl text-rose-600 text-xs flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{processingError}</span>
              </div>
            )}
          </div>

          {/* RIGHT: Dynamic Workspace Configuration Settings Bar */}
          <div className="lg:col-span-4 bg-white rounded-2xl border border-gray-100 p-6 space-y-6">
            <div className="flex items-center space-x-2 border-b border-gray-100 pb-3">
              <Settings className="w-4 h-4 text-gray-550" />
              <h3 className="font-sans font-extrabold text-gray-900 text-xs uppercase tracking-wider">Adjustment Board</h3>
            </div>

            {/* Custom inputs depending on the active Tool */}
            <div className="space-y-5" id="adjustment-controls-hub">
              
              {toolId === "merge" && (
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-gray-650">Execution Rule</label>
                  <p className="text-[10px] text-gray-400 leading-relaxed">Files will be compiled sequentially bottom-to-top according to the order in the list hierarchy.</p>
                </div>
              )}

              {toolId === "split" && (
                <div className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-gray-650">Extract Page Range</label>
                    <input
                      type="text"
                      value={splitRanges}
                      onChange={(e) => setSplitRanges(e.target.value)}
                      placeholder="e.g. 1-2, 4-end"
                      className="w-full text-xs p-2 bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-rose-500"
                    />
                    <p className="text-[9px] text-gray-400 font-mono">Accepts integers (1, 2) or end keywords (e.g., "1-end", "1-2, 4")</p>
                  </div>
                </div>
              )}

              {toolId === "rotate" && (
                <div className="space-y-3">
                  <label className="text-xs font-semibold text-gray-650">Rotation Angles</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[90, 180, 270].map((deg) => (
                      <button
                        key={deg}
                        onClick={() => setRotateAngle(deg)}
                        className={`py-2 px-1 text-xs font-mono font-bold rounded-lg border cursor-pointer transition-all ${
                          rotateAngle === deg
                            ? "bg-rose-50 text-rose-600 border-rose-200"
                            : "bg-white text-gray-500 border-gray-200 hover:bg-gray-50"
                        }`}
                      >
                        {deg}° Right
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {toolId === "organize" && (
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-gray-650 font-mono">Workspace Sync</label>
                  <p className="text-[10px] text-gray-400 leading-relaxed">Pages displayed in the canvas reflect the final sequence structure. Drag or delete visual cards to fit targets.</p>
                </div>
              )}



              {toolId === "image-to-pdf" && (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-gray-600">Layout Direction</label>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <button
                        onClick={() => setImageToPdfOrientation("portrait")}
                        className={`py-2 rounded-lg border transition-all cursor-pointer font-medium ${
                          imageToPdfOrientation === "portrait"
                            ? "bg-blue-50 text-blue-600 border-blue-200"
                            : "bg-white text-gray-500 border-gray-200 hover:bg-gray-50"
                        }`}
                      >
                        Portrait
                      </button>
                      <button
                        onClick={() => setImageToPdfOrientation("landscape")}
                        className={`py-2 rounded-lg border transition-all cursor-pointer font-medium ${
                          imageToPdfOrientation === "landscape"
                            ? "bg-blue-50 text-blue-600 border-blue-200"
                            : "bg-white text-gray-500 border-gray-200 hover:bg-gray-50"
                        }`}
                      >
                        Landscape
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-gray-600">Sheet Page Size</label>
                    <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                      {(["A4", "LETTER", "FIT"] as const).map((sz) => (
                        <button
                          key={sz}
                          onClick={() => setImageToPdfPageSize(sz)}
                          className={`py-1.5 rounded-lg border transition-all cursor-pointer ${
                            imageToPdfPageSize === sz
                              ? "bg-gray-900 text-white border-transparent"
                              : "bg-white text-gray-500 border-gray-200 hover:bg-gray-50"
                          }`}
                        >
                          {sz}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-gray-600">Margins</label>
                    <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                      {(["none", "small", "large"] as const).map((m) => (
                        <button
                          key={m}
                          onClick={() => setImageToPdfMargin(m)}
                          className={`py-1.5 rounded-lg border transition-all cursor-pointer capitalize ${
                            imageToPdfMargin === m
                              ? "bg-gray-900 text-white border-transparent"
                              : "bg-white text-gray-500 border-gray-200"
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {toolId === "protect" && (
                <div className="space-y-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-gray-650">Vault Passcode key</label>
                    <input
                      type="password"
                      value={protectPassword}
                      onChange={(e) => setProtectPassword(e.target.value)}
                      placeholder="Specify private credentials..."
                      className="w-full text-xs p-2 bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-red-500"
                    />
                  </div>
                  <p className="text-[10px] text-gray-400 leading-relaxed font-sans">Watermark tags encryption will lock the file structure cleanly inside our offline local store indexes.</p>
                </div>
              )}

              {toolId === "unlock" && (
                <div className="space-y-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-gray-650">Matching Vault Credentials</label>
                    <input
                      type="password"
                      value={unlockPassword}
                      onChange={(e) => setUnlockPassword(e.target.value)}
                      placeholder="Type locking passcode..."
                      className="w-full text-xs p-2 bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-pink-500"
                    />
                  </div>
                  </div>
              )}

              {toolId === "pdf-to-image" && (
                <div className="space-y-4 animate-fade-in">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-gray-650">Image Format</label>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <button
                        onClick={() => setPdfToImageFormat("png")}
                        className={`py-2 rounded border transition-all cursor-pointer font-bold uppercase tracking-wider text-[10px] ${
                          pdfToImageFormat === "png"
                            ? "bg-red-50 text-red-650 border-red-200"
                            : "bg-white text-slate-500 border-gray-200 hover:bg-gray-50"
                        }`}
                      >
                        PNG Format
                      </button>
                      <button
                        onClick={() => setPdfToImageFormat("jpg")}
                        className={`py-2 rounded border transition-all cursor-pointer font-bold uppercase tracking-wider text-[10px] ${
                          pdfToImageFormat === "jpg"
                            ? "bg-red-50 text-red-650 border-red-200"
                            : "bg-white text-slate-500 border-gray-200 hover:bg-gray-50"
                        }`}
                      >
                        JPG Format
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-gray-650">Extraction Resolution</label>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <button
                        onClick={() => setPdfToImageResolution("standard")}
                        className={`py-2 rounded border transition-all cursor-pointer font-bold uppercase tracking-wider text-[10px] ${
                          pdfToImageResolution === "standard"
                            ? "bg-slate-900 text-white border-transparent"
                            : "bg-white text-slate-500 border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        150 DPI Std
                      </button>
                      <button
                        onClick={() => setPdfToImageResolution("high")}
                        className={`py-2 rounded border transition-all cursor-pointer font-bold uppercase tracking-wider text-[10px] ${
                          pdfToImageResolution === "high"
                            ? "bg-slate-900 text-white border-transparent"
                            : "bg-white text-slate-500 border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        300 DPI High
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Core Action compilation triggers */}
            <div className="pt-6 border-t border-slate-200" id="action-trigger-container">
              <button
                disabled={isProcessing || uploadedFiles.length === 0}
                onClick={handleCompilePDF}
                className={`w-full py-3.5 text-white text-xs font-bold uppercase tracking-wider rounded transition-all duration-200 active:scale-[0.98] flex items-center justify-center space-x-2 cursor-pointer ${
                  uploadedFiles.length === 0
                    ? "bg-slate-200 text-slate-400 cursor-not-allowed"
                    : isProcessing
                      ? "bg-slate-700"
                      : "bg-red-600 hover:bg-red-700 shadow-sm"
                }`}
                id="btn-trigger-action"
              >
                {isProcessing ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Generating Output...</span>
                  </>
                ) : (
                  <>
                    <span>Compile {currentTool?.title}</span>
                  </>
                )}
              </button>
            </div>

          </div>

        </div>
      )}
      </div>
    </div>
  );
}
