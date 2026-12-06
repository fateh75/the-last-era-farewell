import { useState, useEffect } from "react";
import { Delete, Lock, Loader2 } from "lucide-react";
import { api } from "../api";

export default function PinLockScreen({ onUnlock }) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const appendDigit = (digit) => {
    if (loading || pin.length >= 4) return;
    setError("");
    setPin((prev) => prev + digit);
  };

  const handleClear = () => {
    if (loading) return;
    setError("");
    setPin("");
  };

  const handleBackspace = () => {
    if (loading) return;
    setError("");
    setPin((prev) => prev.slice(0, -1));
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    if (pin.length < 4 || loading) return;
    setLoading(true);
    setError("");
    try {
      const res = await api.login(pin);
      onUnlock(res.token, res.message || "Welcome, organizer");
    } catch (err) {
      setError(err.message || "Incorrect PIN");
      setPin("");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      if (/^[0-9]$/.test(e.key)) {
        appendDigit(e.key);
      } else if (e.key === "Backspace") {
        handleBackspace();
      } else if (e.key === "Escape") {
        handleClear();
      } else if (e.key === "Enter" && pin.length === 4) {
        handleSubmit();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

  return (
    <div className="min-h-screen flex items-center justify-center px-6 py-12">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
        {/* Left Hero */}
        <div className="space-y-5">
          <p className="text-xs font-semibold tracking-[0.22em] text-amber-500/90 uppercase">
            Organizer Console
          </p>
          <h1 className="font-serif-display text-5xl sm:text-6xl font-bold leading-[1.05] text-[#f5f3ee]">
            The Last Era
            <span className="block italic text-amber-400 mt-1">Farewell</span>
          </h1>
          <p className="text-base text-zinc-400 max-w-md leading-relaxed">
            Issue signed entry passes, share them on WhatsApp, and check people in at the gate. A
            pass that has been edited or copied by hand will not pass the scan.
          </p>
        </div>

        {/* Right Keypad Card */}
        <form
          onSubmit={handleSubmit}
          className="w-full max-w-md mx-auto bg-[#12141c]/95 border border-white/10 rounded-2xl p-7 shadow-2xl shadow-black/60 backdrop-blur"
        >
          <div className="flex items-center gap-3.5 mb-6">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">Organizer access</h2>
              <p className="text-xs text-zinc-400">Enter your organizer PIN</p>
            </div>
          </div>

          {/* PIN Dots */}
          <div className="h-14 rounded-xl bg-[#0b0d13] border border-white/10 flex items-center justify-center gap-5 mb-5">
            {[0, 1, 2, 3].map((idx) => {
              const filled = idx < pin.length;
              return (
                <span
                  key={idx}
                  className={`w-3 h-3 rounded-full transition-all duration-150 ${
                    filled
                      ? "bg-amber-400 scale-110 shadow-[0_0_10px_rgba(245,158,11,0.65)]"
                      : "bg-zinc-700"
                  }`}
                />
              );
            })}
          </div>

          {error && (
            <p className="text-xs text-rose-400 text-center mb-4 font-medium">{error}</p>
          )}

          {/* 3x4 Keypad */}
          <div className="grid grid-cols-3 gap-2.5 mb-5">
            {keys.map((digit) => (
              <button
                key={digit}
                type="button"
                onClick={() => appendDigit(digit)}
                className="h-12 rounded-xl bg-[#181b25] hover:bg-[#202432] active:scale-[0.98] border border-white/5 text-lg font-medium text-zinc-100 transition cursor-pointer"
              >
                {digit}
              </button>
            ))}

            <button
              type="button"
              onClick={handleClear}
              className="h-12 rounded-xl bg-[#181b25] hover:bg-[#202432] active:scale-[0.98] border border-white/5 text-xs font-semibold tracking-wider text-zinc-400 hover:text-zinc-200 transition cursor-pointer"
            >
              CLR
            </button>
            <button
              type="button"
              onClick={() => appendDigit("0")}
              className="h-12 rounded-xl bg-[#181b25] hover:bg-[#202432] active:scale-[0.98] border border-white/5 text-lg font-medium text-zinc-100 transition cursor-pointer"
            >
              0
            </button>
            <button
              type="button"
              onClick={handleBackspace}
              aria-label="Backspace"
              className="h-12 rounded-xl bg-[#181b25] hover:bg-[#202432] active:scale-[0.98] border border-white/5 flex items-center justify-center text-zinc-300 transition cursor-pointer"
            >
              <Delete className="w-5 h-5" />
            </button>
          </div>

          <button
            type="submit"
            disabled={pin.length < 4 || loading}
            className="w-full h-12 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed bg-amber-500 hover:bg-amber-400 text-zinc-950 shadow-lg shadow-amber-500/20"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Unlocking...
              </>
            ) : (
              "Unlock console"
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
