import QRCode from "qrcode";

export function formatDisplayDate(isoOrString) {
  if (!isoOrString) return "—";
  // Handle YYYY-MM-DD directly
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoOrString)) {
    const [y, m, d] = isoOrString.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  }
  const dt = new Date(isoOrString);
  if (Number.isNaN(dt.getTime())) return isoOrString;
  return dt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export function formatCheckedInTime(iso) {
  if (!iso) return "—";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  const datePart = dt.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const timePart = dt.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  return `${datePart}, ${timePart}`;
}

export function shareOnWhatsApp(pass) {
  const msg = [
    `*The Last Era Farewell — Entry Pass*`,
    `Attendee: ${pass.name}`,
    `Serial: ${pass.serial}`,
    `Purchased: ${formatDisplayDate(pass.purchase_date)}`,
    ``,
    `Present your QR pass at the gate. Valid for one-time entry only.`,
  ].join("\n");
  const url = `https://wa.me/?text=${encodeURIComponent(msg)}`;
  window.open(url, "_blank", "noopener,noreferrer");
}

export async function downloadPassPng(pass) {
  const canvas = document.createElement("canvas");
  canvas.width = 720;
  canvas.height = 980;
  const ctx = canvas.getContext("2d");

  // Background
  ctx.fillStyle = "#0e1017";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle gold border
  ctx.strokeStyle = "#d97706";
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, canvas.width - 48, canvas.height - 48);

  // Inner card border
  ctx.strokeStyle = "rgba(245, 158, 11, 0.25)";
  ctx.lineWidth = 1;
  ctx.strokeRect(36, 36, canvas.width - 72, canvas.height - 72);

  ctx.textAlign = "center";

  // ADMIT ONE
  ctx.fillStyle = "#9ca3af";
  ctx.font = "600 18px Inter, sans-serif";
  ctx.fillText("A D M I T   O N E", canvas.width / 2, 92);

  // Event title
  ctx.fillStyle = "#f5f3ee";
  ctx.font = "700 54px Georgia, serif";
  ctx.fillText("The Last Era", canvas.width / 2, 162);

  ctx.fillStyle = "#f59e0b";
  ctx.font = "italic 700 56px Georgia, serif";
  ctx.fillText("Farewell", canvas.width / 2, 222);

  // Attendee
  ctx.fillStyle = "#9ca3af";
  ctx.font = "600 16px Inter, sans-serif";
  ctx.fillText("A T T E N D E E", canvas.width / 2, 295);

  ctx.fillStyle = "#ffffff";
  ctx.font = "600 40px Inter, sans-serif";
  ctx.fillText(pass.name, canvas.width / 2, 344);

  // Meta row
  ctx.textAlign = "left";
  ctx.fillStyle = "#9ca3af";
  ctx.font = "600 15px Inter, sans-serif";
  ctx.fillText("PURCHASED", 90, 415);
  ctx.fillStyle = "#f5f3ee";
  ctx.font = "600 22px Inter, sans-serif";
  ctx.fillText(formatDisplayDate(pass.purchase_date), 90, 448);

  ctx.textAlign = "right";
  ctx.fillStyle = "#9ca3af";
  ctx.font = "600 15px Inter, sans-serif";
  ctx.fillText("SERIAL", canvas.width - 90, 415);
  ctx.fillStyle = "#f59e0b";
  ctx.font = "600 24px monospace";
  ctx.fillText(pass.serial, canvas.width - 90, 448);

  // QR Box
  const qrDataUrl = await QRCode.toDataURL(pass.qr_payload, {
    width: 380,
    margin: 2,
    color: { dark: "#090a0f", light: "#ffffff" },
    errorCorrectionLevel: "M",
  });

  const qrImg = new Image();
  await new Promise((resolve, reject) => {
    qrImg.onload = resolve;
    qrImg.onerror = reject;
    qrImg.src = qrDataUrl;
  });

  const qrSize = 360;
  const qrX = (canvas.width - qrSize) / 2;
  const qrY = 495;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(qrX - 16, qrY - 16, qrSize + 32, qrSize + 32);
  ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);

  // Footer
  ctx.textAlign = "center";
  ctx.fillStyle = "#9ca3af";
  ctx.font = "500 16px Inter, sans-serif";
  ctx.fillText("Cryptographically signed • Valid for one-time entry", canvas.width / 2, 920);

  const link = document.createElement("a");
  link.download = `${pass.serial}-${pass.name.replace(/\s+/g, "_")}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}
