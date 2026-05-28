import React, { useState, useEffect } from "react";
import { 
  TOOLS_LIST 
} from "../data/tools";
import { 
  ToolID, 
  ProcessingHistory 
} from "../types";
import { 
  Search, 
  Sparkles, 
  Grid, 
  FileCheck, 
  Clock, 
  CheckCircle, 
  Plus,
  Scissors,
  RotateCcw,
  Printer,
  Image as ImageIcon,
  FileText,
  Lock,
  Unlock,
  LayoutGrid,
  FolderCode
} from "lucide-react";

interface DashboardProps {
  onSelectTool: (id: ToolID) => void;
  history: ProcessingHistory[];
  onClearHistory: () => void;
}

// Map tool IDs directly to Lucide Components for absolute type safety and compiling reliability
const ICON_MAP: Record<string, React.ComponentType<any>> = {
  FolderCode: FolderCode,
  Scissors: Scissors,
  LayoutGrid: LayoutGrid,
  RotateCcw: RotateCcw,
  Printer: Printer,
  Image: ImageIcon,
  FileText: FileText,
  Lock: Lock,
  Unlock: Unlock,
  Sparkles: Sparkles,
};

export default function Dashboard({ onSelectTool, history, onClearHistory }: DashboardProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [copiedNotification, setCopiedNotification] = useState<string | null>(null);

  // Filter tools based on search term & selected category
  const filteredTools = TOOLS_LIST.filter((tool) => {
    const matchesSearch = 
      tool.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
      tool.shortDescription.toLowerCase().includes(searchTerm.toLowerCase()) ||
      tool.longDescription.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesCategory = activeCategory === "all" || tool.category === activeCategory;
    
    return matchesSearch && matchesCategory;
  });

  const categories = [
    { id: "all", label: "All Tools", count: TOOLS_LIST.length },
    { id: "organize", label: "Organize Pages", count: TOOLS_LIST.filter(t => t.category === "organize").length },
    { id: "convert", label: "Convert & Edit", count: TOOLS_LIST.filter(t => t.category === "convert").length },
    { id: "security", label: "Security Locks", count: TOOLS_LIST.filter(t => t.category === "security").length },
  ];

  // Quick stats calculations
  const totalProcessed = history.length;
  const successfulRuns = history.filter(h => h.status === "success").length;
  const lastActivity = history.length > 0 ? history[0].timestamp : "No recent activity";

  return (
    <div className="geometric-bg min-h-screen" id="dashboard-main-view">
      <div className="max-w-7xl mx-auto px-6 py-10 space-y-8 animate-fade-in">
        {/* Geometric Balance Header */}
        <div className="text-center max-w-3xl mx-auto space-y-3 pb-4">
          <h1 className="font-sans font-extrabold text-4xl md:text-5xl text-slate-900 tracking-tight leading-tight">
            Every tool you need to work with PDFs
          </h1>
          <p className="text-slate-500 text-base md:text-lg leading-relaxed max-w-2xl mx-auto">
            100% local, secure and easy to use. Merge, split, rotate, convert to images, and protect your documents in seconds.
          </p>
        </div>

        {/* Categorization & Filtering */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          {/* Scrolling pills container */}
          <div className="flex items-center space-x-1.5 overflow-x-auto pb-1 scrollbar-thin scrollbar-thumb-gray-200">
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setActiveCategory(cat.id)}
                className={`px-3.5 py-1.5 rounded text-xs font-semibold uppercase tracking-wider cursor-pointer whitespace-nowrap transition-all duration-150 ${
                  activeCategory === cat.id
                    ? "bg-slate-900 text-white shadow-sm"
                    : "bg-white text-slate-600 hover:bg-slate-50 border border-slate-200"
                }`}
              >
                {cat.label}
                <span className={`ml-1.5 text-[9px] px-1.5 py-0.5 rounded ${activeCategory === cat.id ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"}`}>
                  {cat.count}
                </span>
              </button>
            ))}
          </div>

          {/* Searching text field */}
          <div className="relative w-full md:w-80">
            <input
              type="text"
              placeholder="Search PDF tools..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full text-xs py-2.5 pl-9 pr-4 bg-white border border-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-red-500 focus:border-red-500 transition-all font-sans uppercase tracking-wider"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          </div>
        </div>

        {/* Core visual grid of tools */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6" id="dashboard-tools-mesh-grid">
          {filteredTools.length > 0 ? (
            filteredTools.map((tool) => {
              const IconComp = ICON_MAP[tool.iconName] || FileText;
              return (
                <div
                  key={tool.id}
                  onClick={() => onSelectTool(tool.id)}
                  className="group tool-card bg-white p-6 rounded-lg flex flex-col cursor-pointer"
                  style={{ contentVisibility: "auto" }}
                >
                  <div className="space-y-4">
                    <div className="flex items-start justify-between">
                      <div className={`p-3 rounded-md ${tool.bgColor} text-${tool.color} border ${tool.borderColor}`}>
                        <IconComp className="w-5 h-5" />
                      </div>
                      {tool.badge && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded border border-red-200 bg-red-50 text-red-650 uppercase tracking-wide">
                          {tool.badge}
                        </span>
                      )}
                    </div>

                    <div className="space-y-1">
                      <h3 className="font-sans font-bold text-slate-900 text-base group-hover:text-red-600 transition-colors">
                        {tool.title}
                      </h3>
                      <p className="text-slate-500 text-xs leading-relaxed max-w-sm">
                        {tool.shortDescription}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="col-span-full py-16 text-center space-y-3">
              <div className="p-4 bg-slate-50 text-slate-400 roundedinline-block">
                <Search className="w-8 h-8" />
              </div>
              <h3 className="font-bold text-slate-800">No matching tools found</h3>
              <p className="text-slate-400 text-xs text-slate-500">Try searching for keywords like "merge", "watermark", or "gemini".</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
