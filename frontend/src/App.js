import "@/App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { VideoBridge } from "@/components/player/VideoBridge";
import Home from "@/pages/Home";
import Cinema from "@/pages/Cinema";
import SeatSelection from "@/pages/SeatSelection";
import Settings from "@/pages/Settings";

function App() {
  return (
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
  );
}

export default App;
