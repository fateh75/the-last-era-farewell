import { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import {
  Download,
  Loader2,
  MessageCircle,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { api } from "../api";
import {
  downloadPassPng,
  formatCheckedInTime,
  formatDisplayDate,
  shareOnWhatsApp,
} from "../utils/passExport";

export default function PassesView({
  passes,
  stats,
  nextSerial,
  onPassCreated,
  onPassRevoked,
  onToast,
}) {
  const todayStr = new Date().toISOString().slice(0, 10);
  const [name, setName] = useState("");
  const [purchaseDate, setPurchaseDate] = useState(todayStr);
  const [submitting, setSubmitting] = useState(false);

  const [issuedPass, setIssuedPass] = useState(null);
  const [qrDataUrl, setQrDataUrl] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [revokeTarget, setRevokeTarget] = useState(null);
  const [revoking, setRevoking] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!issuedPass?.qr_payload) {
      setQrDataUrl("");
      return;
    }
    QRCode.toDataURL(issuedPass.qr_payload, {
      width: 260,
      margin: 2,
      color: { dark: "#090a0f", light: "#ffffff" },
      errorCorrectionLevel: "M",
    }).then((url) => {
      if (!cancelled) setQrDataUrl(url);
    });
    return () => {
      cancelled = true;
    };
  }, [issuedPass]);

  const handleGenerate = async (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    try {
      const res = await api.createPass(trimmed, purchaseDate);
      setIssuedPass(res.pass);
      onPassCreated(res.pass, res.next_serial);
      setName("");
      onToast(`Pass ${res.pass.serial} issued for ${res.pass.name}`);
    } catch (err) {
      onToast(err.message || "Could not issue pass", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const confirmRevoke = async () => {
    if (!revokeTarget || revoking) return;
    setRevoking(true);
    try {
      const res = await api.revokePass(revokeTarget.serial);
      onPassRevoked(res.pass);
      if (issuedPass?.serial === res.pass.serial) {
        setIssuedPass(res.pass);
      }
      onToast(`Pass ${res.pass.serial} revoked`);
      setRevokeTarget(null);
    } catch (err) {
      onToast(err.message || "Could not revoke pass", "error");
    } finally {
      setRevoking(false);
    }
  };

  const filteredPasses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return passes.filter((p) => {
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) || p.serial.toLowerCase().includes(q)
      );
    });
  }, [passes, search, statusFilter]);

  const previewName = name.trim() || issuedPass?.name || "Attendee name";
  const previewSerial =
    name.trim() || !issuedPass ? nextSerial : issuedPass.serial;
  const previewDate =
    name.trim() || !issuedPass
      ? formatDisplayDate(purchaseDate)
      : formatDisplayDate(issuedPass.purchase_date);

  const showIssuedQr = !name.trim() && issuedPass && qrDataUrl;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.22em] text-amber-500/90 uppercase mb-1.5">
            Pass Desk
          </p>
          <h1 className="font-serif-display text-4xl sm:text-5xl font-bold text-[#f5f3ee]">
            Issue <span className="italic text-amber-400">signed passes</span>
          </h1>
        </div>
        <p className="text-xs sm:text-sm text-zinc-400 max-w-sm leading-relaxed">
          Every QR carries a tamper-proof signature. Edited, screenshot-forged or made-up passes
          show as fake at the gate.
        </p>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="ISSUED" value={stats.issued} color="text-white" />
        <StatCard label="CHECKED IN" value={stats.checked_in} color="text-emerald-400" />
        <StatCard label="YET TO ARRIVE" value={stats.yet_to_arrive} color="text-amber-400" />
        <StatCard label="REVOKED" value={stats.revoked} color="text-rose-400" />
      </div>

      {/* Generator + Live Pass Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: New Pass Form */}
        <form
          onSubmit={handleGenerate}
          className="lg:col-span-7 bg-[#12141c]/90 border border-white/10 rounded-2xl p-6 space-y-5"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-white font-semibold text-base">
              <Sparkles className="w-4 h-4 text-amber-400" />
              New pass
            </div>
            <span className="text-xs text-zinc-400 font-mono-code">
              Next serial: <span className="text-amber-400 font-semibold">{nextSerial}</span>
            </span>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
              Attendee Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Aarav Sharma"
              required
              className="w-full h-11 px-3.5 rounded-xl bg-[#0b0d13] border border-white/10 focus:border-amber-500/60 focus:outline-none text-sm text-white placeholder:text-zinc-600 transition"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
                Purchase Date
              </label>
              <input
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                required
                className="w-full h-11 px-3.5 rounded-xl bg-[#0b0d13] border border-white/10 focus:border-amber-500/60 focus:outline-none text-sm text-white transition"
              />
            </div>

            <button
              type="submit"
              disabled={!name.trim() || submitting}
              className="h-11 px-5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-zinc-950 font-semibold text-sm flex items-center justify-center gap-2 transition cursor-pointer shadow-lg shadow-amber-500/15"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Generating...
                </>
              ) : (
                "Generate pass"
              )}
            </button>
          </div>

          <div className="rounded-xl bg-[#0b0d13]/80 border border-white/5 p-3.5 text-xs text-zinc-400 leading-relaxed">
            <span className="text-amber-400 font-semibold">How it stays unforgeable:</span> the QR
            holds a code signed with a secret key only this server knows. Changing even one
            character breaks the signature, and every pass also has to match a record in the
            register. Each pass admits one person, once.
          </div>
        </form>

        {/* Right: Ticket Preview */}
        <div className="lg:col-span-5 space-y-3">
          <div className="rounded-2xl bg-gradient-to-b from-[#171a24] to-[#0f1118] border border-amber-500/25 p-6 text-center shadow-xl">
            <p className="text-[10px] tracking-[0.28em] text-zinc-400 uppercase mb-2">
              Admit One
            </p>
            <h3 className="font-serif-display text-3xl font-bold text-[#f5f3ee] leading-tight">
              The Last Era
              <span className="block italic text-amber-400">Farewell</span>
            </h3>

            <div className="mt-5 pt-4 border-t border-white/10">
              <p className="text-[10px] tracking-[0.2em] text-zinc-500 uppercase mb-1">
                Attendee
              </p>
              <p className="text-xl font-semibold text-white truncate">{previewName}</p>
            </div>

            <div className="mt-4 flex items-center justify-between text-left px-2">
              <div>
                <p className="text-[10px] tracking-[0.18em] text-zinc-500 uppercase">
                  Purchased
                </p>
                <p className="text-xs font-medium text-zinc-200 mt-0.5">{previewDate}</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] tracking-[0.18em] text-zinc-500 uppercase">
                  Serial
                </p>
                <p className="text-xs font-mono-code font-semibold text-amber-400 mt-0.5">
                  {previewSerial}
                </p>
              </div>
            </div>

            <div className="mt-5 flex justify-center">
              {showIssuedQr ? (
                <div className="p-2.5 bg-white rounded-xl shadow-md">
                  <img
                    src={qrDataUrl}
                    alt={`QR code for ${issuedPass.serial}`}
                    className="w-40 h-40"
                  />
                </div>
              ) : (
                <div className="w-44 h-44 rounded-xl border border-dashed border-white/15 bg-[#0b0d13]/70 flex flex-col items-center justify-center p-4 text-zinc-500 text-xs">
                  <span>QR appears once issued</span>
                </div>
              )}
            </div>
          </div>

          {showIssuedQr ? (
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => downloadPassPng(issuedPass)}
                className="h-10 rounded-xl bg-[#181b25] hover:bg-[#212533] border border-white/10 text-xs font-semibold text-zinc-100 flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Download className="w-4 h-4 text-amber-400" />
                Download PNG
              </button>
              <button
                type="button"
                onClick={() => shareOnWhatsApp(issuedPass)}
                className="h-10 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-xs font-semibold text-emerald-300 flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                WhatsApp
              </button>
            </div>
          ) : (
            <p className="text-[11px] text-zinc-500 text-center">
              Live preview. Generate the pass to sign it and add its QR.
            </p>
          )}
        </div>
      </div>

      {/* Register Table */}
      <div className="bg-[#12141c]/90 border border-white/10 rounded-2xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-serif-display text-2xl font-bold text-white">Register</h2>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name or serial"
                className="h-9 pl-9 pr-3 rounded-lg bg-[#0b0d13] border border-white/10 focus:border-amber-500/60 focus:outline-none text-xs text-white placeholder:text-zinc-500 w-52"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 px-3 rounded-lg bg-[#0b0d13] border border-white/10 text-xs text-zinc-200 focus:outline-none focus:border-amber-500/60"
            >
              <option value="all">All passes</option>
              <option value="valid">Valid</option>
              <option value="used">Used</option>
              <option value="revoked">Revoked</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/10 text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
                <th className="py-3 pr-4">Serial</th>
                <th className="py-3 pr-4">Name</th>
                <th className="py-3 pr-4">Purchased</th>
                <th className="py-3 pr-4">Status</th>
                <th className="py-3 pr-4">Checked In</th>
                <th className="py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-sm">
              {filteredPasses.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-zinc-500 text-xs">
                    No passes match your filter yet.
                  </td>
                </tr>
              ) : (
                filteredPasses.map((pass) => (
                  <tr key={pass.serial} className="hover:bg-white/[0.02] transition">
                    <td className="py-3.5 pr-4 font-mono-code text-xs font-semibold text-amber-400">
                      {pass.serial}
                    </td>
                    <td className="py-3.5 pr-4 font-medium text-zinc-100">{pass.name}</td>
                    <td className="py-3.5 pr-4 text-xs text-zinc-400">
                      {formatDisplayDate(pass.purchase_date)}
                    </td>
                    <td className="py-3.5 pr-4">
                      <StatusBadge status={pass.status} />
                    </td>
                    <td className="py-3.5 pr-4 text-xs text-zinc-400">
                      {formatCheckedInTime(pass.checked_in_at)}
                    </td>
                    <td className="py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          title="Download PNG"
                          onClick={() => downloadPassPng(pass)}
                          className="p-1.5 rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white transition cursor-pointer"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          title="Share on WhatsApp"
                          onClick={() => shareOnWhatsApp(pass)}
                          className="p-1.5 rounded-lg hover:bg-white/10 text-zinc-400 hover:text-emerald-400 transition cursor-pointer"
                        >
                          <MessageCircle className="w-4 h-4" />
                        </button>
                        {pass.status !== "revoked" && (
                          <button
                            type="button"
                            title="Revoke pass"
                            onClick={() => setRevokeTarget(pass)}
                            className="p-1.5 rounded-lg hover:bg-rose-500/15 text-zinc-400 hover:text-rose-400 transition cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Revoke Modal */}
      {revokeTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#151822] border border-white/10 p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between">
              <h3 className="text-lg font-semibold text-white">
                Revoke {revokeTarget.serial}?
              </h3>
              <button
                type="button"
                onClick={() => setRevokeTarget(null)}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              {revokeTarget.name}&apos;s pass will be rejected at the gate. This cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setRevokeTarget(null)}
                className="h-9 px-4 rounded-lg bg-[#1e2230] hover:bg-[#272c3d] text-xs font-medium text-zinc-200 cursor-pointer"
              >
                Keep pass
              </button>
              <button
                type="button"
                disabled={revoking}
                onClick={confirmRevoke}
                className="h-9 px-4 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {revoking ? "Revoking..." : "Revoke pass"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ label, value, color }) {
  return (
    <div className="bg-[#12141c]/90 border border-white/10 rounded-2xl p-4 sm:p-5">
      <p className="text-[10px] font-semibold tracking-[0.2em] text-zinc-500 uppercase">
        {label}
      </p>
      <p className={`text-3xl font-bold mt-2 ${color}`}>{value}</p>
    </div>
  );
}

function StatusBadge({ status }) {
  if (status === "valid") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
        Valid
      </span>
    );
  }
  if (status === "used") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-amber-500/15 text-amber-400 border border-amber-500/25">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
        Used
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-rose-500/15 text-rose-400 border border-rose-500/25">
      <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
      Revoked
    </span>
  );
}
