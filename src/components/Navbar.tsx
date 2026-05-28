import React, { useEffect, useState } from "react";
import { 
  FileText, 
  ArrowLeft, 
  Sparkles, 
  CheckCircle, 
  AlertCircle, 
  Activity,
  LogOut,
  ChevronDown,
  User as UserIcon
} from "lucide-react";
import { ToolID, User } from "../types";

interface NavbarProps {
  currentTool: ToolID;
  setCurrentTool: (tool: ToolID) => void;
  currentUser: User | null;
  onLogout: () => void;
  onOpenAuth: (mode: "login" | "signup") => void;
}

const AVATAR_BG_MAP: Record<string, string> = {
  blue: "bg-blue-600 text-white shadow-blue-100",
  rose: "bg-rose-600 text-white shadow-rose-100",
  amber: "bg-amber-500 text-white shadow-amber-100",
  emerald: "bg-emerald-600 text-white shadow-emerald-100",
  violet: "bg-violet-600 text-white shadow-violet-100",
};

export default function Navbar({ 
  currentTool, 
  setCurrentTool,
  currentUser,
  onLogout,
  onOpenAuth
}: NavbarProps) {
  const [serverStatus, setServerStatus] = useState<"connecting" | "healthy" | "offline">("connecting");
  const [aiEnabled, setAiEnabled] = useState(false);
  const [showUserDropdown, setShowUserDropdown] = useState(false);

  useEffect(() => {
    // Check connection with Express backend
    fetch("/api/health")
      .then((res) => res.json())
      .then((data) => {
        if (data && data.status === "ok") {
          setServerStatus("healthy");
          setAiEnabled(data.aiEnabled);
        } else {
          setServerStatus("offline");
        }
      })
      .catch((err) => {
        console.error("Express status poll failed:", err);
        setServerStatus("offline");
      });
  }, []);

  return (
    <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-gray-100 px-6 py-4">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        {/* Brand logo & path */}
        <div className="flex items-center space-x-3 md:space-x-4">
          {currentTool !== "dashboard" && (
            <button
              onClick={() => setCurrentTool("dashboard")}
              className="group p-2 rounded-lg text-gray-500 hover:text-gray-950 hover:bg-slate-100/80 transition-all duration-200"
              title="Return to Dashboard"
              id="btn-nav-back"
            >
              <ArrowLeft className="w-5 h-5 group-hover:-translate-x-0.5 transition-transform" />
            </button>
          )}

          <div 
            className="flex items-center gap-2 cursor-pointer shrink-0" 
            onClick={() => setCurrentTool("dashboard")}
            id="logo-branding-container"
          >
            <img 
              src="https://lh3.googleusercontent.com/u/0/d/1DY32Ebw6cz_hEuuTU9L_EAs5a7MtcxH4=w400-h400"
              alt="Paperify Logo"
              className="w-8 h-8 rounded-lg object-contain shadow-sm border border-slate-100 bg-white"
              onError={(e) => {
                e.currentTarget.src = "https://drive.google.com/thumbnail?id=1DY32Ebw6cz_hEuuTU9L_EAs5a7MtcxH4&sz=w200";
              }}
              referrerPolicy="no-referrer"
            />
          </div>

          <div className="flex flex-col">
            <div className="flex items-center space-x-2">
              <span 
                className="font-sans font-extrabold text-xl tracking-tight text-slate-950 cursor-pointer"
                onClick={() => setCurrentTool("dashboard")}
              >
                PAPER<span className="text-red-650">IFY</span>
              </span>
            </div>
            
            {currentTool !== "dashboard" && currentTool !== "login" && currentTool !== "signup" && (
              <span className="text-[10px] font-mono text-slate-400 uppercase tracking-widest">
                Workspace / {currentTool.replace("-", " ")}
              </span>
            )}
            {(currentTool === "login" || currentTool === "signup") && (
              <span className="text-[10px] font-mono text-slate-400 uppercase tracking-widest animate-pulse">
                Interactive Security Gateway
              </span>
            )}
          </div>
        </div>

        {/* Right side controls / Auth */}
        {!currentUser ? (
          <div className="flex items-center space-x-4 text-xs font-bold">
            <button 
              onClick={() => onOpenAuth("login")}
              className="text-slate-600 hover:text-red-600 transition-colors cursor-pointer uppercase tracking-wider"
              id="btn-nav-login"
            >
              Log in
            </button>
            <button 
              onClick={() => onOpenAuth("signup")}
              className="bg-red-600 hover:bg-red-700 text-white px-4 py-2.5 rounded transition-all cursor-pointer uppercase tracking-wider shadow-sm"
              id="btn-nav-signup"
            >
              Sign up
            </button>
          </div>
        ) : (
          /* User Profile Action Dropdown */
          <div className="relative" id="user-profile-dropdown-container">
            <button
              onClick={() => setShowUserDropdown(!showUserDropdown)}
              className="flex items-center space-x-2 text-slate-750 hover:text-slate-950 focus:outline-none cursor-pointer p-1.5 rounded-lg hover:bg-slate-100/60 transition-all"
              id="btn-nav-user-menu"
            >
              <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs uppercase tracking-wider shadow-sm ${AVATAR_BG_MAP[currentUser.avatarColor] || "bg-rose-600 text-white"}`}>
                {currentUser.name ? currentUser.name.substring(0, 2) : "US"}
              </div>
              <span className="hidden md:inline text-xs font-bold text-slate-700 max-w-[120px] truncate">
                {currentUser.name}
              </span>
              <ChevronDown className="w-4 h-4 text-slate-400" />
            </button>

            {/* Float Dropdown overlay options */}
            {showUserDropdown && (
              <>
                {/* Backdrop handler to close menu */}
                <div className="fixed inset-0 z-10" onClick={() => setShowUserDropdown(false)} />
                
                <div className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-lg border border-slate-100 py-2.5 z-20 animate-scale-up text-left">
                  {/* Account Metadata specification */}
                  <div className="px-4 py-2.5 border-b border-gray-100 flex items-center space-x-3">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm uppercase shrink-0 ${AVATAR_BG_MAP[currentUser.avatarColor] || "bg-rose-600 text-white"}`}>
                      {currentUser.name ? currentUser.name.substring(0, 2) : "US"}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-gray-950 truncate">{currentUser.name}</div>
                      <div className="text-[10px] text-gray-400 truncate">{currentUser.email}</div>
                    </div>
                  </div>

                  {/* Operational controls */}
                  <div className="px-2 py-1.5">
                    <div className="px-2 py-1 text-[9px] font-mono text-gray-400 uppercase tracking-widest font-semibold">
                      Account status
                    </div>
                    <div className="flex items-center justify-between px-2 py-1.5 text-xs text-gray-650 font-medium">
                      <span className="flex items-center space-x-1.5">
                        <UserIcon className="w-3.5 h-3.5 text-slate-400" />
                        <span>Member type</span>
                      </span>
                      <span className="text-[10px] bg-red-50 text-red-655 px-1.5 py-0.5 rounded border border-red-100 font-extrabold uppercase tracking-widest">
                        Premium (Local)
                      </span>
                    </div>
                  </div>

                  {/* Sign out link trigger */}
                  <div className="border-t border-gray-100 px-2 pt-1.5">
                    <button
                      onClick={() => {
                        setShowUserDropdown(false);
                        onLogout();
                      }}
                      className="w-full px-2.5 py-2 text-left text-xs font-bold text-rose-600 hover:text-rose-700 hover:bg-rose-50/50 rounded-lg flex items-center space-x-2 transition-all cursor-pointer"
                      id="btn-nav-logout"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Log out from account</span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
