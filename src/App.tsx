import React, { useState, useEffect } from "react";
import Navbar from "./components/Navbar";
import Dashboard from "./components/Dashboard";
import Workspace from "./components/Workspace";
import AuthContainer from "./components/AuthContainer";
import { ToolID, ProcessingHistory, User } from "./types";

export default function App() {
  const [currentTool, setCurrentTool] = useState<ToolID>("dashboard");
  const [history, setHistory] = useState<ProcessingHistory[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authModal, setAuthModal] = useState<{ isOpen: boolean; mode: "login" | "signup" }>({
    isOpen: false,
    mode: "login",
  });

  // Load user session on initial boot
  useEffect(() => {
    try {
      const savedUser = localStorage.getItem("paperify_session_user");
      if (savedUser) {
        setCurrentUser(JSON.parse(savedUser));
      }
    } catch (e) {
      console.error("Failed to load user session:", e);
    }
  }, []);

  // Load operation histories from standard client-side localStorage
  useEffect(() => {
    try {
      const cached = localStorage.getItem("pdf_toolkit_history");
      if (cached) {
        setHistory(JSON.parse(cached));
      }
    } catch (e) {
      console.error("Failed to load history cache:", e);
    }
  }, []);

  const handleLoginSuccess = (user: User) => {
    setCurrentUser(user);
    try {
      localStorage.setItem("paperify_session_user", JSON.stringify(user));
    } catch (e) {
      console.error("Failed to save user session:", e);
    }
    // Reset any auth modals and routes nicely
    setAuthModal({ isOpen: false, mode: "login" });
    if (currentTool === "login" || currentTool === "signup") {
      setCurrentTool("dashboard");
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    try {
      localStorage.removeItem("paperify_session_user");
    } catch (e) {
      console.error("Failed to clear user session:", e);
    }
    setCurrentTool("dashboard");
  };

  // Update operation histories to storage unit
  const handleAddHistory = (record: ProcessingHistory) => {
    setHistory((prev) => {
      const updated = [record, ...prev].slice(0, 50); // Keep max 50 items
      try {
        localStorage.setItem("pdf_toolkit_history", JSON.stringify(updated));
      } catch (e) {
        console.error("Failed to persist history record:", e);
      }
      return updated;
    });
  };

  const handleClearHistory = () => {
    setHistory([]);
    try {
      localStorage.removeItem("pdf_toolkit_history");
    } catch (e) {
      console.error("Failed to clear history record:", e);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50/50 flex flex-col text-slate-800 antialiased font-sans" id="application-shell-container">
      {/* Brand Navigation strip */}
      <Navbar 
        currentTool={currentTool} 
        setCurrentTool={setCurrentTool} 
        currentUser={currentUser}
        onLogout={handleLogout}
        onOpenAuth={(mode) => setAuthModal({ isOpen: true, mode })}
      />

      {/* Main viewport area */}
      <main className="flex-1 pb-16">
        {currentTool === "login" || currentTool === "signup" ? (
          <div className="max-w-7xl mx-auto px-6 py-12 flex items-center justify-center min-h-[70vh]">
            <AuthContainer 
              initialMode={currentTool} 
              onSuccess={handleLoginSuccess}
              showCloseButton={false}
            />
          </div>
        ) : currentTool === "dashboard" ? (
          <Dashboard 
            onSelectTool={(id) => setCurrentTool(id)} 
            history={history}
            onClearHistory={handleClearHistory}
          />
        ) : (
          <Workspace 
            toolId={currentTool} 
            onGoBack={() => setCurrentTool("dashboard")}
            onAddHistory={handleAddHistory}
          />
        )}
      </main>

      {/* Absolute auth modal background overlay */}
      {authModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-fade-in">
          <div className="absolute inset-0 bg-slate-900/30" onClick={() => setAuthModal({ ...authModal, isOpen: false })} />
          <div className="relative z-10 w-full max-w-md animate-scale-up">
            <AuthContainer 
              initialMode={authModal.mode}
              onSuccess={handleLoginSuccess}
              onClose={() => setAuthModal({ ...authModal, isOpen: false })}
            />
          </div>
        </div>
      )}

      {/* Soft branding visual footer container */}
      <footer className="py-6 border-t border-gray-100 bg-white text-center text-xs text-gray-400 font-sans mt-auto">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            &copy; {new Date().getFullYear()} Paperify Inc. All rights reserved. Run completely local.
          </div>
        </div>
      </footer>
    </div>
  );
}

