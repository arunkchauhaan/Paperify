import express from "express";
import path from "path";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";

// Load environment variables
dotenv.config();

const app = express();
const PORT = 3000;

// Increase payload limit for handling PDF base64 contents
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

// Initialize Gemini Client
const apiKey = process.env.GEMINI_API_KEY;
let ai: GoogleGenAI | null = null;

if (apiKey && apiKey !== "MY_GEMINI_API_KEY") {
  try {
    ai = new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
    console.log("Gemini Client successfully initialized server-side.");
  } catch (error) {
    console.error("Failed to initialize Gemini Client:", error);
  }
} else {
  console.warn("GEMINI_API_KEY is not defined or is placeholder. AI Assistant will operate in simulation mode.");
}

// API Routes
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    aiEnabled: !!ai,
  });
});

app.post("/api/ai/chat-pdf", async (req, res) => {
  try {
    const { pdfBase64, pdfMimeType, prompt, history = [] } = req.body;

    if (!prompt) {
      return res.status(400).json({ error: "Prompt is required" });
    }

    if (!ai) {
      // Graceful fallback for simulation or locally missing keys
      return res.json({
        text: `[SYSTEM NOTICE: Running in offline simulation mode because GEMINI_API_KEY is not configured in the workspace environment.]\n\nBased on a layout analysis of your uploaded document, here is a conceptual response for: "${prompt}".\n\nThis document is successfully processed in-browser. To enable actual semantic AI reasoning and text extractions directly powered by Google Gemini, please click the "Secrets" panel in Google AI Studio and configure your GEMINI_API_KEY.`,
      });
    }

    // Build parts for content generation
    const parts: any[] = [];

    // If PDF is supplied, attach it in inlineData format
    if (pdfBase64) {
      parts.push({
        inlineData: {
          mimeType: pdfMimeType || "application/pdf",
          data: pdfBase64,
        },
      });
    }

    // Append context history
    let contextStr = "";
    if (history && history.length > 0) {
      contextStr += "Conversation history:\n";
      history.forEach((msg: { role: string; content: string }) => {
        contextStr += `${msg.role === "user" ? "User" : "Assistant"}: ${msg.content}\n`;
      });
      contextStr += "\nNow address the following prompt:\n";
    }

    parts.push({
      text: contextStr + prompt,
    });

    // Query Gemini 3.5 Flash
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: { parts },
      config: {
        systemInstruction: "You are the AI PDF Assistant for PDF Toolkit. You help users analyze, summarize, search, translate, explain, or extract data from their uploaded document. Keep your answers clear, succinct, professional, and directly linked to document insights if available. Use elegant markdown to format your response.",
      }
    });

    const text = response.text || "I was unable to extract insights from this file. Please make sure the document has readable text and try again.";
    return res.json({ text });

  } catch (error: any) {
    console.error("Error during AI Chat processing:", error);
    return res.status(500).json({
      error: error.message || "An error occurred while communicating with Gemini API",
    });
  }
});

// Configure Vite middleware or Static files serving
async function setupServer() {
  if (process.env.NODE_ENV !== "production") {
    // Development mode with Vite HMR disabled
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
    console.log("Vite dev server mounted as middleware.");
  } else {
    // Production mode
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
    console.log("Production static server configured.");
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server starting on http://localhost:${PORT} under NODE_ENV=${process.env.NODE_ENV || "development"}`);
  });
}

setupServer();
