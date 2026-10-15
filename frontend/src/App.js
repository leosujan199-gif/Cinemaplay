import React from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { VideoBridge } from "@/components/player/VideoBridge";
import Home from "@/pages/Home";
import Cinema from "@/pages/Cinema";
import SeatSelection from "@/pages/SeatSelection";
import Settings from "@/pages/Settings";

class CinemaErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("CinemaPlay caught error:", error, errorInfo);
  }

  handleReset = () => {
    try {
      localStorage.removeItem("cinema.prefs.v1");
    } catch {}
    window.location.href = "/";
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 flex flex-col items-center justify-center bg-[#070709] p-6 text-center text-gray-200">
          <div className="max-w-md rounded-2xl border border-white/10 bg-black/60 p-8 backdrop-blur-xl shadow-2xl">
            <h1 className="font-heading text-3xl font-semibold uppercase tracking-wider text-red-500">
              Auditorium Notice
            </h1>
            <p className="mt-4 text-sm text-gray-400">
              An unexpected display issue occurred in the 3D cinema. Click below to reset the cinema session and return to the lobby.
            </p>
            <button
              onClick={this.handleReset}
              className="mt-6 inline-flex items-center justify-center rounded-full bg-red-600 px-6 py-2.5 text-sm font-semibold text-white shadow-lg transition-transform hover:scale-105 hover:bg-red-500 active:scale-95"
            >
              Reload Cinema
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function App() {
  return (
    <CinemaErrorBoundary>
      <TooltipProvider delayDuration={300}>
        <BrowserRouter>
          <VideoBridge />
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/cinema" element={<Cinema />} />
            <Route path="/seat-selection" element={<SeatSelection />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<Home />} />
          </Routes>
          <Toaster position="top-center" theme="dark" toastOptions={{ className: "!bg-black/85 !border-white/10 !text-gray-100 backdrop-blur-xl" }} />
        </BrowserRouter>
      </TooltipProvider>
    </CinemaErrorBoundary>
  );
}

export default App;
