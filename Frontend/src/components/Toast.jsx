import React, { useEffect, useState } from "react";

const Toast = () => {
  const [toast, setToast] = useState(null);

  useEffect(() => {
    let timer;
    const handleToast = (e) => {
      const { message, type = "info" } = e.detail || {};
      if (!message) return;
      setToast({ message, type });
      clearTimeout(timer);
      timer = setTimeout(() => setToast(null), 3500);
    };

    window.addEventListener("vibecast:toast", handleToast);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("vibecast:toast", handleToast);
    };
  }, []);

  if (!toast) return null;

  const colors = {
    error: "bg-red-600/95 border-red-400/40 text-white",
    success: "bg-emerald-600/95 border-emerald-400/40 text-white",
    info: "bg-zinc-900/95 border-zinc-700 text-zinc-100",
  };

  return (
    <div className="fixed bottom-24 right-4 z-[100] max-w-sm animate-fade-in">
      <div className={`px-4 py-3 rounded-xl border shadow-xl backdrop-blur-md text-sm font-medium flex items-center gap-3 ${colors[toast.type] || colors.info}`}>
        <span>{toast.message}</span>
        <button
          onClick={() => setToast(null)}
          className="text-white/70 hover:text-white text-xs ml-auto"
          aria-label="Dismiss"
        >
          ✕
        </button>
      </div>
    </div>
  );
};

export default Toast;