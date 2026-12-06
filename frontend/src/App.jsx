import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, LogOut, QrCode, Ticket, XCircle } from "lucide-react";
import { api, getStoredToken, setStoredToken } from "./api";
import GateScannerView from "./components/GateScannerView";
import PassesView from "./components/PassesView";
import PinLockScreen from "./components/PinLockScreen";

export default function App() {
  const [token, setToken] = useState(() => getStoredToken());
  const [activeTab, setActiveTab] = useState("passes");

  const [passes, setPasses] = useState([]);
  const [nextSerial, setNextSerial] = useState("TLE-0001");
  const [stats, setStats] = useState({
    issued: 0,
    checked_in: 0,
    yet_to_arrive: 0,
    revoked: 0,
  });

  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = "success") => {
    setToast({ message, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(id);
  }, [toast]);

  const loadPasses = useCallback(async () => {
    if (!token) return;
    try {
      const data = await api.listPasses();
      setPasses(data.passes || []);
      setNextSerial(data.next_serial || "TLE-0001");
      setStats(
        data.stats || {
          issued: 0,
          checked_in: 0,
          yet_to_arrive: 0,
          revoked: 0,
        }
      );
    } catch (err) {
      if (err.status === 401) {
        setStoredToken("");
        setToken("");
      }
    }
  }, [token]);

  useEffect(() => {
    loadPasses();
  }, [loadPasses]);

  const recomputeStats = (list) => ({
    issued: list.length,
    checked_in: list.filter((p) => p.status === "used").length,
    yet_to_arrive: list.filter((p) => p.status === "valid").length,
    revoked: list.filter((p) => p.status === "revoked").length,
  });

  const handleUnlock = (newToken, message) => {
    setStoredToken(newToken);
    setToken(newToken);
    showToast(message || "Welcome, organizer");
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // Ignore logout network error
    }
    setStoredToken("");
    setToken("");
  };

  const handlePassCreated = (newPass, updatedNextSerial) => {
    setPasses((prev) => {
      const next = [newPass, ...prev];
      setStats(recomputeStats(next));
      return next;
    });
    if (updatedNextSerial) setNextSerial(updatedNextSerial);
  };

  const handlePassUpdated = (updatedPass) => {
    setPasses((prev) => {
      const next = prev.map((p) =>
        p.serial === updatedPass.serial ? updatedPass : p
      );
      setStats(recomputeStats(next));
      return next;
    });
  };

  if (!token) {
    return <PinLockScreen onUnlock={handleUnlock} />;
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#090a0f]/85 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <Ticket className="w-4 h-4" />
            </div>
            <span className="font-serif-display text-xl font-bold text-[#f5f3ee]">
              The Last Era{" "}
              <span className="italic text-amber-400">Farewell</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("passes")}
              className={`h-9 px-3.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition cursor-pointer ${
                activeTab === "passes"
                  ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                  : "text-zinc-400 hover:text-white hover:bg-white/5"
              }`}
            >
              <Ticket className="w-3.5 h-3.5" />
              Passes
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("scanner")}
              className={`h-9 px-3.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition cursor-pointer ${
                activeTab === "scanner"
                  ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                  : "text-zinc-400 hover:text-white hover:bg-white/5"
              }`}
            >
              <QrCode className="w-3.5 h-3.5" />
              Gate Scanner
            </button>

            <button
              type="button"
              onClick={handleLogout}
              title="Lock console"
              className="h-9 w-9 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5 flex items-center justify-center transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8">
        {activeTab === "passes" ? (
          <PassesView
            passes={passes}
            stats={stats}
            nextSerial={nextSerial}
            onPassCreated={handlePassCreated}
            onPassRevoked={handlePassUpdated}
            onToast={showToast}
          />
        ) : (
          <GateScannerView
            admittedCount={stats.checked_in}
            onPassScanned={handlePassUpdated}
          />
        )}
      </main>

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl bg-[#141722] border border-white/15 shadow-2xl text-xs font-medium text-white">
          {toast.type === "error" ? (
            <XCircle className="w-4 h-4 text-rose-400" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
