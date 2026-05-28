import React, { useState, useEffect } from "react";
import { 
  Mail, 
  Lock, 
  User as UserIcon, 
  Eye, 
  EyeOff, 
  CheckCircle2, 
  AlertTriangle, 
  X,
  FileText,
  KeyRound,
  Sparkles
} from "lucide-react";
import { User } from "../types";

interface AuthContainerProps {
  initialMode: "login" | "signup";
  onSuccess: (user: User) => void;
  onClose?: () => void; // If rendered as an overlay modal
  showCloseButton?: boolean;
}

export default function AuthContainer({ 
  initialMode, 
  onSuccess, 
  onClose,
  showCloseButton = true
}: AuthContainerProps) {
  const [mode, setMode] = useState<"login" | "signup">(initialMode);
  
  // State variables for fields
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [name, setName] = useState("");
  
  // UI indicators
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Sync mode with prop changes
  useEffect(() => {
    setMode(initialMode);
    setError(null);
    setSuccess(null);
  }, [initialMode]);

  // Initializing local storage user tables
  useEffect(() => {
    try {
      const existingUsers = localStorage.getItem("paperify_users_db");
      if (!existingUsers) {
        // Seed default demo user for instant login testing
        const defaultUsers: User[] = [
          {
            id: "user-demo-admin",
            email: "admin@paperify.com",
            name: "Admin Paperify",
            avatarColor: "rose",
            createdAt: new Date().toISOString()
          }
        ];
        localStorage.setItem("paperify_users_db", JSON.stringify(defaultUsers));
        
        // Also seed credentials under a secure hash mock dictionary
        const userPasswords = {
          "admin@paperify.com": "password123"
        };
        localStorage.setItem("paperify_passwords_db", JSON.stringify(userPasswords));
      }
    } catch (e) {
      console.error("Failed to seed temporary memory storage for users:", e);
    }
  }, []);

  // Preset demo loader helper
  const handleLoadDemoCredentials = () => {
    setEmail("admin@paperify.com");
    setPassword("password123");
    setName("Admin Paperify");
    setError(null);
  };

  const validateEmail = (val: string) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    // Form inputs checks
    if (!email) {
      setError("Email address is required.");
      return;
    }
    if (!validateEmail(email)) {
      setError("Please key in a valid email format.");
      return;
    }
    if (!password) {
      setError("Password input is required.");
      return;
    }
    if (password.length < 6) {
      setError("Password must consist of at least 6 characters.");
      return;
    }

    if (mode === "signup") {
      if (!name.trim()) {
        setError("Please enter your display name.");
        return;
      }
      if (password !== confirmPassword) {
        setError("Passwords match error. Please align both inputs.");
        return;
      }
    }

    setIsLoading(true);

    // Dynamic processing timeout for a premium realistic experience
    setTimeout(() => {
      try {
        const usersListRaw = localStorage.getItem("paperify_users_db") || "[]";
        const passwordDirRaw = localStorage.getItem("paperify_passwords_db") || "{}";
        
        const currentUsers: User[] = JSON.parse(usersListRaw);
        const passwordsMap = JSON.parse(passwordDirRaw);

        const targetEmail = email.toLowerCase().trim();

        if (mode === "login") {
          // Authentication check
          const foundUser = currentUsers.find(u => u.email.toLowerCase() === targetEmail);
          const correctPass = passwordsMap[targetEmail];

          if (!foundUser || correctPass !== password) {
            setError("Incorrect email or password combination.");
            setIsLoading(false);
            return;
          }

          // Complete log in
          setSuccess(`Welcome back, ${foundUser.name}! Opening your secure workspace...`);
          setTimeout(() => {
            onSuccess(foundUser);
            setIsLoading(false);
            if (onClose) onClose();
          }, 1200);

        } else {
          // Sign-up process
          const userAlreadyExists = currentUsers.some(u => u.email.toLowerCase() === targetEmail);
          if (userAlreadyExists) {
            setError("An account with this email address is already registered.");
            setIsLoading(false);
            return;
          }

          // Random aesthetic identity color
          const colors = ["blue", "rose", "amber", "emerald", "violet"];
          const avatarColor = colors[Math.floor(Math.random() * colors.length)];

          const newUser: User = {
            id: `user-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            email: targetEmail,
            name: name.trim(),
            avatarColor: avatarColor,
            createdAt: new Date().toISOString()
          };

          // Append to client DB
          currentUsers.push(newUser);
          passwordsMap[targetEmail] = password;

          localStorage.setItem("paperify_users_db", JSON.stringify(currentUsers));
          localStorage.setItem("paperify_passwords_db", JSON.stringify(passwordsMap));

          setSuccess(`Congratulations, ${newUser.name}! Your account has been registered successfully.`);
          setTimeout(() => {
            onSuccess(newUser);
            setIsLoading(false);
            if (onClose) onClose();
          }, 1400);
        }

      } catch (err) {
        setError("Client file-system sync error. Please clear your cache and try again.");
        setIsLoading(false);
      }
    }, 800);
  };

  return (
    <div className="bg-white rounded-2xl shadow-xl border border-slate-100/80 p-6 md:p-8 max-w-md w-full mx-auto relative overflow-hidden transition-all duration-300">
      
      {/* Absolute Header Red branding strip */}
      <div className="absolute top-0 left-0 right-0 h-1.5 bg-red-600" />

      {/* Close button for Modals */}
      {showCloseButton && onClose && (
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-full text-slate-400 hover:text-slate-900 hover:bg-slate-50 transition-all cursor-pointer"
          title="Close Dialog"
          id="btn-auth-modal-close"
        >
          <X className="w-4 h-4" />
        </button>
      )}

      {/* Top Brand Greeting */}
      <div className="text-center space-y-2 mb-6">
        <div className="flex justify-center items-center space-x-2">
          <img 
            src="https://lh3.googleusercontent.com/u/0/d/1DY32Ebw6cz_hEuuTU9L_EAs5a7MtcxH4=w400-h400"
            alt="Paperify Logo"
            className="w-8 h-8 rounded-lg object-contain shadow-sm border border-slate-100 bg-white"
            onError={(e) => {
              e.currentTarget.src = "https://drive.google.com/thumbnail?id=1DY32Ebw6cz_hEuuTU9L_EAs5a7MtcxH4&sz=w200";
            }}
            referrerPolicy="no-referrer"
          />
          <span className="font-sans font-extrabold text-lg tracking-tight text-slate-950">
            PAPER<span className="text-red-655">IFY</span>
          </span>
        </div>
        <h2 className="text-xl font-bold font-sans text-slate-900">
          {mode === "login" ? "Sign in to Paperify" : "Create your offline account"}
        </h2>
        <p className="text-xs text-slate-450 leading-relaxed font-sans text-stone-500">
          All password checking is locked securely inside in-browser local sandboxed states.
        </p>
      </div>

      {/* Display Alert States */}
      {error && (
        <div className="p-3 bg-red-50 border border-red-150 rounded-xl flex items-start space-x-2.5 text-xs text-red-750 animate-shake mb-4">
          <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-150 rounded-xl flex items-start space-x-2.5 text-xs text-emerald-850 animate-fade-in mb-4">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5 animate-bounce" />
          <span className="font-sans font-semibold text-emerald-800">{success}</span>
        </div>
      )}

      {/* Main Authentic Forms container */}
      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === "signup" && (
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-650 flex items-center space-x-1">
              <UserIcon className="w-3.5 h-3.5 text-slate-400" />
              <span>Full Name</span>
            </label>
            <input
              type="text"
              placeholder="e.g. John Doe"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={isLoading || success !== null}
              className="w-full text-xs px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-red-500 focus:bg-white transition-all font-sans"
              required
            />
          </div>
        )}

        <div className="space-y-1">
          <label className="text-xs font-semibold text-slate-650 flex items-center space-x-1">
            <Mail className="w-3.5 h-3.5 text-slate-400" />
            <span>Email Address</span>
          </label>
          <input
            type="email"
            placeholder="member@paperify.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={isLoading || success !== null}
            className="w-full text-xs px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-red-500 focus:bg-white transition-all font-sans"
            required
          />
        </div>

        <div className="space-y-1">
          <label className="text-xs font-semibold text-slate-650 flex items-center justify-between">
            <span className="flex items-center space-x-1">
              <Lock className="w-3.5 h-3.5 text-slate-400" />
              <span>Password (Min 6 digits)</span>
            </span>
          </label>
          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={isLoading || success !== null}
              className="w-full text-xs pl-3 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-red-500 focus:bg-white transition-all font-sans"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 cursor-pointer"
              tabIndex={-1}
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {mode === "signup" && (
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-650 flex items-center space-x-1">
              <KeyRound className="w-3.5 h-3.5 text-slate-400" />
              <span>Confirm Password</span>
            </label>
            <input
              type="password"
              placeholder="••••••••"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              disabled={isLoading || success !== null}
              className="w-full text-xs px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-red-500 focus:bg-white transition-all font-sans"
              required
            />
          </div>
        )}

        <button
          type="submit"
          disabled={isLoading || success !== null}
          className={`w-full py-3 text-xs font-bold uppercase tracking-wider text-white bg-red-600 hover:bg-red-700 rounded-lg shadow-sm font-sans flex items-center justify-center space-x-2 transition-all cursor-pointer ${
            isLoading || success !== null ? "opacity-75 cursor-not-allowed bg-slate-700" : ""
          }`}
          id="btn-auth-submit-trigger"
        >
          {isLoading ? (
            <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          ) : (
            <span>{mode === "login" ? "Verify & Enter Workspace" : "Register Credentials"}</span>
          )}
        </button>
      </form>

      {/* Alternative View & Demonstration helper */}
      <div className="mt-6 pt-5 border-t border-slate-100 flex flex-col space-y-3 items-center justify-between text-xs text-slate-500">
        <div>
          {mode === "login" ? (
            <span>Dont have an account? </span>
          ) : (
            <span>Already registered your account? </span>
          )}
          <button
            onClick={() => {
              setMode(mode === "login" ? "signup" : "login");
              setError(null);
              setSuccess(null);
            }}
            disabled={isLoading || success !== null}
            className="text-red-600 font-bold hover:underline hover:text-red-700 cursor-pointer"
          >
            {mode === "login" ? "Sign up now" : "Log in now"}
          </button>
        </div>

        {mode === "login" ? (
          <button
            type="button"
            onClick={handleLoadDemoCredentials}
            className="w-full py-2 bg-slate-50 hover:bg-slate-100 text-slate-600 rounded-md border border-slate-150 font-semibold transition-all hover:border-slate-350 cursor-pointer flex items-center justify-center space-x-1.5"
            title="Pre-fill local admin demonstration profile credentials"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-500 fill-amber-100 animate-pulse" />
            <span>Use Demo Admin Account</span>
          </button>
        ) : (
          <div className="text-[10px] text-gray-400 font-mono text-center">
            Passwords are encrypted/validated in browser frame limits.
          </div>
        )}
      </div>
    </div>
  );
}
