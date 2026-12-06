import { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import {
  Camera,
  CameraOff,
  CheckCircle2,
  Clock,
  Loader2,
  QrCode,
  ScanLine,
  XCircle,
} from "lucide-react";
import { api } from "../api";
import { formatCheckedInTime, formatDisplayDate } from "../utils/passExport";

export default function GateScannerView({ admittedCount, onPassScanned }) {
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [serialInput, setSerialInput] = useState("");
  const [checking, setChecking] = useState(false);
  const [scanResult, setScanResult] = useState(null);

  const scannerRef = useRef(null);
  const lastCodeRef = useRef("");
  const lastTimeRef = useRef(0);

  const stopCamera = async () => {
    if (scannerRef.current) {
      try {
        if (scannerRef.current.isScanning) {
          await scannerRef.current.stop();
        }
        await scannerRef.current.clear();
      } catch {
        // Ignore cleanup errors
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const performScan = async (code) => {
    const trimmed = code.trim();
    if (!trimmed || checking) return;
    setChecking(true);
    try {
      const res = await api.scanPass(trimmed);
      setScanResult(res);
      if (res.pass) {
        onPassScanned(res.pass);
      }
    } catch (err) {
      setScanResult({
        result: "fake",
        title: "SCAN ERROR",
        message: err.message || "Could not verify pass.",
      });
    } finally {
      setChecking(false);
    }
  };

  const startCamera = async () => {
    setCameraError("");
    try {
      const html5QrCode = new Html5Qrcode("qr-reader-region");
      scannerRef.current = html5QrCode;
      await html5QrCode.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          const now = Date.now();
          if (
            decodedText === lastCodeRef.current &&
            now - lastTimeRef.current < 3000
          ) {
            return;
          }
          lastCodeRef.current = decodedText;
          lastTimeRef.current = now;
          performScan(decodedText);
        },
        () => {}
      );
      setCameraActive(true);
    } catch (err) {
      setCameraError(
        err?.message || "Could not access camera. Check browser permissions or enter serial below."
      );
      setCameraActive(false);
    }
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    if (!serialInput.trim() || checking) return;
    await performScan(serialInput);
    setSerialInput("");
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <p className="text-[11px] font-semibold tracking-[0.22em] text-amber-500/90 uppercase mb-1.5">
          Gate Check-In
        </p>
        <h1 className="font-serif-display text-4xl sm:text-5xl font-bold text-[#f5f3ee]">
          Scan <span className="italic text-amber-400">&amp; admit</span>
        </h1>
        <p className="text-xs sm:text-sm text-zinc-400 mt-2 max-w-lg leading-relaxed">
          Point the camera at a pass QR. Genuine passes are marked used right away, so the same
          pass can&apos;t get in twice.
        </p>
      </div>

      {/* Main Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Camera + Manual Input */}
        <div className="lg:col-span-6 space-y-4">
          <div className="relative rounded-2xl bg-[#12141c] border border-white/10 overflow-hidden aspect-[4/3] flex items-center justify-center">
            <div className="absolute top-3 right-3 z-20 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-mono-code font-semibold text-emerald-400">
              {admittedCount} ADMITTED
            </div>

            <div
              id="qr-reader-region"
              className={`w-full h-full ${cameraActive ? "block" : "hidden"}`}
            />

            {!cameraActive && (
              <div className="flex flex-col items-center justify-center text-zinc-500 gap-2.5 p-6 text-center">
                <ScanLine className="w-8 h-8 text-amber-500/60" />
                <p className="text-xs font-medium text-zinc-400">Camera is off</p>
                {cameraError && (
                  <p className="text-[11px] text-rose-400 max-w-xs">{cameraError}</p>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={cameraActive ? stopCamera : startCamera}
            className={`w-full h-11 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition cursor-pointer ${
              cameraActive
                ? "bg-[#1b1e29] hover:bg-[#232736] text-zinc-100 border border-white/10"
                : "bg-amber-500 hover:bg-amber-400 text-zinc-950 shadow-lg shadow-amber-500/15"
            }`}
          >
            {cameraActive ? (
              <>
                <CameraOff className="w-4 h-4" />
                Stop camera
              </>
            ) : (
              <>
                <Camera className="w-4 h-4" />
                Start camera
              </>
            )}
          </button>

          <form onSubmit={handleManualSubmit} className="flex items-center gap-2.5">
            <div className="relative flex-1">
              <QrCode className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={serialInput}
                onChange={(e) => setSerialInput(e.target.value)}
                placeholder="OR TYPE SERIAL, E.G. TLE-0007"
                className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-[#0b0d13] border border-white/10 focus:border-amber-500/60 focus:outline-none text-xs font-mono-code text-white placeholder:text-zinc-500 uppercase"
              />
            </div>
            <button
              type="submit"
              disabled={!serialInput.trim() || checking}
              className="h-11 px-5 rounded-xl bg-[#1a1d28] hover:bg-[#232736] border border-white/10 text-xs font-semibold text-zinc-100 disabled:opacity-40 cursor-pointer transition"
            >
              Check in
            </button>
          </form>
        </div>

        {/* Right: Result Card */}
        <div className="lg:col-span-6">
          {checking ? (
            <div className="rounded-2xl bg-[#12141c] border border-white/10 min-h-[260px] flex items-center justify-center">
              <Loader2 className="w-8 h-8 text-amber-400 animate-spin" />
            </div>
          ) : !scanResult ? (
            <div className="rounded-2xl bg-[#12141c]/90 border border-white/10 min-h-[260px] flex flex-col items-center justify-center p-8 text-center">
              <h3 className="text-lg font-semibold text-white">Waiting for a pass</h3>
              <p className="text-xs text-zinc-400 mt-2 max-w-xs leading-relaxed">
                The result shows here in green (admit), amber (already used) or red (fake or
                revoked).
              </p>
            </div>
          ) : (
            <ResultCard
              scanResult={scanResult}
              onReset={() => setScanResult(null)}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function ResultCard({ scanResult, onReset }) {
  const { result, title, message, pass, serial } = scanResult;

  const styles = {
    admitted: {
      wrapper: "bg-emerald-950/60 border-emerald-500/40",
      iconBg: "bg-emerald-500/20 text-emerald-400",
      Icon: CheckCircle2,
      titleColor: "text-emerald-300",
    },
    used: {
      wrapper: "bg-amber-950/60 border-amber-500/40",
      iconBg: "bg-amber-500/20 text-amber-400",
      Icon: Clock,
      titleColor: "text-amber-300",
    },
    revoked: {
      wrapper: "bg-rose-950/60 border-rose-500/40",
      iconBg: "bg-rose-500/20 text-rose-400",
      Icon: XCircle,
      titleColor: "text-rose-300",
    },
    fake: {
      wrapper: "bg-rose-950/60 border-rose-500/40",
      iconBg: "bg-rose-500/20 text-rose-400",
      Icon: XCircle,
      titleColor: "text-rose-300",
    },
  }[result || "fake"];

  const { Icon } = styles;

  return (
    <div className={`rounded-2xl border p-6 space-y-5 shadow-xl ${styles.wrapper}`}>
      <div className="flex items-start gap-4">
        <div className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${styles.iconBg}`}>
          <Icon className="w-6 h-6" />
        </div>
        <div>
          <p className="text-[10px] font-semibold tracking-[0.22em] text-zinc-400 uppercase">
            The Last Era Farewell
          </p>
          <h2 className={`text-2xl sm:text-3xl font-bold tracking-tight mt-0.5 ${styles.titleColor}`}>
            {title}
          </h2>
          <p className="text-xs text-zinc-300 mt-1">{message}</p>
        </div>
      </div>

      {pass ? (
        <div className="pt-4 border-t border-white/10 space-y-4">
          <div>
            <p className="text-[10px] tracking-[0.18em] text-zinc-400 uppercase">Name</p>
            <p className="text-xl font-semibold text-white mt-0.5">{pass.name}</p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-[10px] tracking-[0.18em] text-zinc-400 uppercase">
                Purchase Date
              </p>
              <p className="text-sm font-medium text-zinc-100 mt-0.5">
                {formatDisplayDate(pass.purchase_date)}
              </p>
            </div>
            <div>
              <p className="text-[10px] tracking-[0.18em] text-zinc-400 uppercase">
                Serial No.
              </p>
              <p className="text-sm font-mono-code font-semibold text-zinc-100 mt-0.5">
                {pass.serial}
              </p>
            </div>
          </div>

          {pass.checked_in_at && (
            <div>
              <p className="text-[10px] tracking-[0.18em] text-zinc-400 uppercase">
                Checked In At
              </p>
              <p className="text-sm font-medium text-zinc-100 mt-0.5">
                {formatCheckedInTime(pass.checked_in_at)}
              </p>
            </div>
          )}
        </div>
      ) : (
        serial && (
          <div className="pt-4 border-t border-white/10">
            <p className="text-[10px] tracking-[0.18em] text-zinc-400 uppercase">Scanned Serial</p>
            <p className="text-sm font-mono-code font-semibold text-zinc-200 mt-0.5">{serial}</p>
          </div>
        )
      )}

      <button
        type="button"
        onClick={onReset}
        className="w-full h-11 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
      >
        <ScanLine className="w-4 h-4" />
        Scan next pass
      </button>
    </div>
  );
}
