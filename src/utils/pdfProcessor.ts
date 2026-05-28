import { PDFDocument, rgb, StandardFonts, degrees } from "pdf-lib";

/**
 * Reads a PDF ArrayBuffer and returns its page count.
 */
export async function getPDFPageCount(buffer: ArrayBuffer): Promise<number> {
  try {
    const pdf = await PDFDocument.load(buffer, { ignoreEncryption: true });
    return pdf.getPageCount();
  } catch (error) {
    console.error("Error reading PDF page count:", error);
    return 1; // Fallback default
  }
}

/**
 * Combines multiple PDF ArrayBuffers together into a single PDF.
 */
export async function mergePDFs(files: ArrayBuffer[]): Promise<Uint8Array> {
  const mergedPdf = await PDFDocument.create();
  
  for (const fileBuffer of files) {
    try {
      const pdf = await PDFDocument.load(fileBuffer, { ignoreEncryption: true });
      const copiedPages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
      copiedPages.forEach((page) => mergedPdf.addPage(page));
    } catch (err) {
      console.error("Failed to copy pages for merging a file:", err);
    }
  }
  
  return await mergedPdf.save();
}

/**
 * Extracts specified page ranges from a PDF.
 * Ranges string format: "1-3, 5, 8-10" or similar.
 */
export async function splitPDF(
  fileBuffer: ArrayBuffer,
  rangesText: string,
  totalPdfPages: number
): Promise<{ name: string; bytes: Uint8Array; pageCount: number }[]> {
  const pdf = await PDFDocument.load(fileBuffer, { ignoreEncryption: true });
  const results: { name: string; bytes: Uint8Array; pageCount: number }[] = [];
  
  // Parse ranges (e.g. "1-2, 4")
  const parsedRanges = parseRanges(rangesText, totalPdfPages);
  
  let rangeIdx = 1;
  for (const pageIndices of parsedRanges) {
    if (pageIndices.length === 0) continue;
    
    const splitPdf = await PDFDocument.create();
    const copiedPages = await splitPdf.copyPages(pdf, pageIndices);
    copiedPages.forEach((page) => splitPdf.addPage(page));
    
    const bytes = await splitPdf.save();
    results.push({
      name: `split_range_${rangeIdx}.pdf`,
      bytes,
      pageCount: pageIndices.length,
    });
    rangeIdx++;
  }
  
  return results;
}

/**
 * Rotates all pages of a PDF by a set number of degrees (90, 180, 270).
 */
export async function rotatePDF(fileBuffer: ArrayBuffer, angleOffset: number): Promise<Uint8Array> {
  const pdf = await PDFDocument.load(fileBuffer, { ignoreEncryption: true });
  const pages = pdf.getPages();
  
  for (const page of pages) {
    const currentRotation = page.getRotation().angle;
    page.setRotation(degrees((currentRotation + angleOffset) % 360));
  }
  
  return await pdf.save();
}

/**
 * Reorders or filters the pages of a single PDF according to a list of page indices.
 * Useful for the "Organize PDF" visual workspace.
 */
export async function reorderPDFPages(fileBuffer: ArrayBuffer, indexList: number[]): Promise<Uint8Array> {
  const pdf = await PDFDocument.load(fileBuffer, { ignoreEncryption: true });
  const organizedPdf = await PDFDocument.create();
  
  const copiedPages = await organizedPdf.copyPages(pdf, indexList);
  copiedPages.forEach((page) => organizedPdf.addPage(page));
  
  return await organizedPdf.save();
}

/**
 * Applies a text watermark to all pages in a PDF based on color, size, text, and opacity.
 */
export async function applyWatermark(
  fileBuffer: ArrayBuffer,
  text: string,
  options: {
    fontColor: string; // Hex string e.g. "#FF0000"
    fontSize: number;
    opacity: number; // 0 to 1
    position: "top-left" | "top-right" | "center" | "bottom-left" | "bottom-right";
    rotationAngle: number; // in degrees
  }
): Promise<Uint8Array> {
  const pdf = await PDFDocument.load(fileBuffer, { ignoreEncryption: true });
  const pages = pdf.getPages();
  
  // Load font
  const helveticaFont = await pdf.embedFont(StandardFonts.HelveticaBold);
  
  // Parse colors
  const { r, g, b } = hexToRgb(options.fontColor);
  
  for (const page of pages) {
    const { width, height } = page.getSize();
    const textWidth = helveticaFont.widthOfTextAtSize(text, options.fontSize);
    const textHeight = options.fontSize;
    
    let x = width / 2 - textWidth / 2;
    let y = height / 2 - textHeight / 2;
    
    const margin = 30;
    
    switch (options.position) {
      case "top-left":
        x = margin;
        y = height - margin - textHeight;
        break;
      case "top-right":
        x = width - margin - textWidth;
        y = height - margin - textHeight;
        break;
      case "bottom-left":
        x = margin;
        y = margin;
        break;
      case "bottom-right":
        x = width - margin - textWidth;
        y = margin;
        break;
      case "center":
      default:
        x = width / 2 - textWidth / 2;
        y = height / 2 - textHeight / 2;
        break;
    }
    
    page.drawText(text, {
      x,
      y,
      size: options.fontSize,
      font: helveticaFont,
      color: rgb(r, g, b),
      opacity: options.opacity,
      rotate: degrees(options.rotationAngle),
    });
  }
  
  return await pdf.save();
}

/**
 * Adds page numbers to pages of a PDF document.
 */
export async function addPageNumbersToPDF(
  fileBuffer: ArrayBuffer,
  options: {
    format: "simple" | "detailed"; // "1" vs "Page 1 of 5"
    position: "bottom-left" | "bottom-center" | "bottom-right" | "top-right";
    startNumber: number;
  }
): Promise<Uint8Array> {
  const pdf = await PDFDocument.load(fileBuffer, { ignoreEncryption: true });
  const pages = pdf.getPages();
  const totalPages = pages.length;
  
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const size = 10;
  const color = rgb(0.3, 0.3, 0.3); // muted gray
  
  for (let idx = 0; idx < totalPages; idx++) {
    const page = pages[idx];
    const pageNum = options.startNumber + idx;
    const text = options.format === "detailed" 
      ? `Page ${pageNum} of ${totalPages + options.startNumber - 1}` 
      : `${pageNum}`;
    
    const { width, height } = page.getSize();
    const textWidth = font.widthOfTextAtSize(text, size);
    
    let x = width - textWidth - 25;
    let y = 25;
    
    switch (options.position) {
      case "bottom-left":
        x = 25;
        y = 25;
        break;
      case "bottom-center":
        x = width / 2 - textWidth / 2;
        y = 25;
        break;
      case "bottom-right":
        x = width - textWidth - 25;
        y = 25;
        break;
      case "top-right":
        x = width - textWidth - 25;
        y = height - 25;
        break;
    }
    
    page.drawText(text, {
      x,
      y,
      size,
      font,
      color,
    });
  }
  
  return await pdf.save();
}

/**
 * Synthesizes a fresh PDF from rich text / Markdown styled content in real-time.
 */
export async function generatePDFFromText(
  text: string,
  title: string = "Document Output"
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdf.embedFont(StandardFonts.HelveticaBold);
  const italicFont = await pdf.embedFont(StandardFonts.HelveticaOblique);
  
  // Standard page setup
  let page = pdf.addPage([595.28, 841.89]); // A4
  const { width, height } = page.getSize();
  
  const margin = 50;
  let currentY = height - margin;
  
  // Draw Document Title
  page.drawText(title, {
    x: margin,
    y: currentY,
    size: 24,
    font: boldFont,
    color: rgb(0.12, 0.15, 0.18),
  });
  
  currentY -= 40;
  
  // Split lines
  const lines = text.split("\n");
  const maxLineWidth = width - margin * 2;
  
  for (const rawLine of lines) {
    if (currentY < margin + 40) {
      // Add a clean new page if overflowing
      page = pdf.addPage([595.28, 841.89]);
      currentY = height - margin;
    }
    
    const trimmed = rawLine.trim();
    if (trimmed.startsWith("# ")) {
      currentY -= 15;
      page.drawText(trimmed.replace("# ", ""), {
        x: margin,
        y: currentY,
        size: 16,
        font: boldFont,
        color: rgb(0.18, 0.22, 0.28),
      });
      currentY -= 25;
    } else if (trimmed.startsWith("## ")) {
      currentY -= 10;
      page.drawText(trimmed.replace("## ", ""), {
        x: margin,
        y: currentY,
        size: 13,
        font: boldFont,
        color: rgb(0.25, 0.3, 0.38),
      });
      currentY -= 20;
    } else if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
      // Bullet point
      const bulletText = trimmed.substring(2);
      page.drawText("•", { x: margin, y: currentY, size: 10, font });
      
      const wrappedLines = wrapText(bulletText, maxLineWidth - 15, font, 10);
      wrappedLines.forEach((wLine, index) => {
        if (currentY < margin + 20) {
          page = pdf.addPage([595.28, 841.89]);
          currentY = height - margin;
        }
        page.drawText(wLine, {
          x: margin + 15,
          y: currentY,
          size: 10,
          font,
          color: rgb(0.2, 0.2, 0.2),
        });
        currentY -= 15;
      });
    } else if (trimmed === "") {
      currentY -= 12; // Empty paragraph spacing
    } else {
      // Paragraph body text with wrapping
      const wrappedLines = wrapText(trimmed, maxLineWidth, font, 10);
      wrappedLines.forEach((wLine) => {
        if (currentY < margin + 20) {
          page = pdf.addPage([595.28, 841.89]);
          currentY = height - margin;
        }
        page.drawText(wLine, {
          x: margin,
          y: currentY,
          size: 10,
          font,
          color: rgb(0.2, 0.2, 0.2),
        });
        currentY -= 15;
      });
      currentY -= 5;
    }
  }
  
  return await pdf.save();
}

/**
 * Combines standard images (PNG/JPG) to form a multi-page PDF.
 */
export async function convertImagesToPDF(
  images: { file: File; arrayBuffer: ArrayBuffer }[],
  options: {
    orientation: "portrait" | "landscape";
    pageSize: "A4" | "LETTER" | "FIT";
    margin: "none" | "small" | "large";
  }
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  
  let marginSize = 0;
  if (options.margin === "small") marginSize = 15;
  if (options.margin === "large") marginSize = 40;
  
  for (const { file, arrayBuffer } of images) {
    try {
      const mime = file.type;
      let pdfImage;
      
      if (mime === "image/jpeg" || mime === "image/jpg") {
        pdfImage = await pdf.embedJpg(arrayBuffer);
      } else if (mime === "image/png") {
        pdfImage = await pdf.embedPng(arrayBuffer);
      } else {
        console.warn(`Skipping image ${file.name}. Only PNG and JPEG/JPG are supported.`);
        continue;
      }
      
      let imgWidth = pdfImage.width;
      let imgHeight = pdfImage.height;
      
      let pageWidth = 595.28; // Default A4 Portrait
      let pageHeight = 841.89;
      
      // Determine base page size
      if (options.pageSize === "LETTER") {
        pageWidth = 612;
        pageHeight = 792;
      } else if (options.pageSize === "FIT") {
        pageWidth = imgWidth + marginSize * 2;
        pageHeight = imgHeight + marginSize * 2;
      }
      
      // Rotate standard page if landscape selected
      if (options.orientation === "landscape" && options.pageSize !== "FIT") {
        const temp = pageWidth;
        pageWidth = pageHeight;
        pageHeight = temp;
      }
      
      const page = pdf.addPage([pageWidth, pageHeight]);
      
      // Calculate scaling to preserve aspect ratio within margins
      const maxWidth = pageWidth - marginSize * 2;
      const maxHeight = pageHeight - marginSize * 2;
      
      const widthRatio = maxWidth / imgWidth;
      const heightRatio = maxHeight / imgHeight;
      const scale = Math.min(widthRatio, heightRatio, 1);
      
      const finalWidth = imgWidth * scale;
      const finalHeight = imgHeight * scale;
      
      // Center image inside card bounds
      const x = marginSize + (maxWidth - finalWidth) / 2;
      const y = marginSize + (maxHeight - finalHeight) / 2;
      
      page.drawImage(pdfImage, {
        x,
        y,
        width: finalWidth,
        height: finalHeight,
      });
      
    } catch (err) {
      console.error("Failed to fit image into PDF page:", err);
    }
  }
  
  return await pdf.save();
}

/* Helper Functions */

/**
 * Text wrapper function to wrap words to line bounding limits.
 */
function wrapText(text: string, maxWidth: number, font: any, size: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let currentLine = "";
  
  for (const word of words) {
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    const testWidth = font.widthOfTextAtSize(testLine, size);
    
    if (testWidth > maxWidth) {
      if (currentLine) {
        lines.push(currentLine);
      }
      currentLine = word;
    } else {
      currentLine = testLine;
    }
  }
  if (currentLine) {
    lines.push(currentLine);
  }
  
  return lines;
}

/**
 * Map hex strings into rgb objects.
 */
function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const norm = hex.replace("#", "");
  if (norm.length === 3) {
    const r = parseInt(norm[0] + norm[0], 16) / 255;
    const g = parseInt(norm[1] + norm[1], 16) / 255;
    const b = parseInt(norm[2] + norm[2], 16) / 255;
    return { r, g, b };
  }
  const r = parseInt(norm.substring(0, 2), 16) / 255 || 0;
  const g = parseInt(norm.substring(2, 4), 16) / 255 || 0;
  const b = parseInt(norm.substring(4, 6), 16) / 255 || 0;
  return { r, g, b };
}

/**
 * Parses page range rules like "1-3, 5, 8-end" into absolute 0-indexed integer arrays.
 */
function parseRanges(rangesText: string, totalPages: number): number[][] {
  const outputs: number[][] = [];
  const sections = rangesText.split(",");
  
  for (const rawSec of sections) {
    const sec = rawSec.trim();
    if (!sec) continue;
    
    if (sec.includes("-")) {
      const parts = sec.split("-");
      let startNum = parseInt(parts[0].trim());
      let endPart = parts[1].trim();
      let endNum = endPart.toLowerCase() === "end" ? totalPages : parseInt(endPart);
      
      if (isNaN(startNum) || startNum < 1) startNum = 1;
      if (isNaN(endNum) || endNum > totalPages) endNum = totalPages;
      
      const list: number[] = [];
      for (let i = startNum; i <= endNum; i++) {
        list.push(i - 1); // convert to 0-based index
      }
      if (list.length > 0) {
        outputs.push(list);
      }
    } else {
      let pageNum = sec.toLowerCase() === "end" ? totalPages : parseInt(sec);
      if (!isNaN(pageNum) && pageNum >= 1 && pageNum <= totalPages) {
        outputs.push([pageNum - 1]);
      }
    }
  }
  
  if (outputs.length === 0) {
    // default range of everything
    const all: number[] = [];
    for (let i = 0; i < totalPages; i++) {
       all.push(i);
    }
    outputs.push(all);
  }
  
  return outputs;
}
