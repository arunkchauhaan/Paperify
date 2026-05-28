/**
 * Types and interfaces for the PDF Toolkit application.
 */

export type ToolID =
  | "dashboard"
  | "merge"
  | "split"
  | "rotate"
  | "organize"
  | "protect"
  | "unlock"
  | "image-to-pdf"
  | "pdf-to-image"
  | "login"
  | "signup";

export interface User {
  id: string;
  email: string;
  name: string;
  avatarColor: string; // e.g., 'blue', 'rose', 'amber', 'emerald', 'violet'
  createdAt: string;
}

export interface ToolMeta {
  id: ToolID;
  title: string;
  shortDescription: string;
  longDescription: string;
  category: "organize" | "convert" | "security";
  iconName: string; // Used to reference Lucide icons dynamically
  badge?: string;
  color: string; // Tailwind class string for accent color (eg 'rose-500')
  bgColor: string; // Tailwind bg class (eg 'bg-rose-50')
  borderColor: string;
}

export interface UploadedFile {
  id: string; // unique ID
  file: File; // Native File object
  name: string;
  size: number;
  type: string;
  arrayBuffer: ArrayBuffer; // Direct data buffer for browser handling
  base64?: string; // Optional for Gemini encoding
  pageCount?: number; // Decoded in-browser page count
  rotation?: number; // Current assigned rotation offset (0, 90, 180, 270)
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
}

export interface ProcessingHistory {
  id: string;
  tool: ToolID;
  timestamp: string;
  inputFiles: string[];
  outputName: string;
  outputSize: number;
  status: "success" | "failed";
}
