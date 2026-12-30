"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  PackageCheck,
  Printer,
  ScanBarcode,
  Ship,
  Upload,
  X,
} from "lucide-react";
import { detectCarrierFromTracking } from "@/lib/domain/barcodes";
import { calculateVolumetricWeightLbs } from "@/lib/domain/pricing";
import type {
  ParcelCondition,
  Profile,
  UserRole,
  WarehouseParcel,
} from "@/lib/domain/types";
import { StatusBadge } from "./status-badge";

interface WarehouseIntakeFormProps {
  customers: Profile[];
  initialParcels: WarehouseParcel[];
  role: UserRole;
}

const PHOTO_PRESETS = [
  { label: "Sneakers Box", url: "/images/intake-sneakers.jpg" },
  { label: "Electronics", url: "/images/intake-electronics.jpg" },
  { label: "Skincare", url: "/images/intake-skincare.jpg" },
  { label: "Apparel", url: "/images/intake-apparel.jpg" },
];

const SAMPLE_BARCODES = [
  "1Z999AA10123456799",
  "TBA408112938471",
  "9400111899562541990123",
  "7489021145789988",
  "4920194821",
];

type BarcodeDetectorLike = {
  detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
};

export function WarehouseIntakeForm({
  customers,
  initialParcels,
  role,
}: WarehouseIntakeFormProps) {
  const router = useRouter();
  const [parcels, setParcels] = useState<WarehouseParcel[]>(initialParcels);
  const [suiteId, setSuiteId] = useState(customers[0]?.suiteId ?? "SUITE-10042");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [carrier, setCarrier] = useState("UPS");
  const [merchantName, setMerchantName] = useState("");
  const [description, setDescription] = useState("");
  const [declaredValueUsd, setDeclaredValueUsd] = useState("85");
  const [actualWeightLbs, setActualWeightLbs] = useState("2.4");
  const [lengthIn, setLengthIn] = useState("12");
  const [widthIn, setWidthIn] = useState("9");
  const [heightIn, setHeightIn] = useState("6");
  const [rackBinCode, setRackBinCode] = useState("RACK-A-08");
  const [selectedPhotos, setSelectedPhotos] = useState<string[]>([
    "/images/intake-apparel.jpg",
  ]);
  const [condition, setCondition] = useState<ParcelCondition>("INTACT");
  const [damagedOnArrival, setDamagedOnArrival] = useState(false);
  const [isFragile, setIsFragile] = useState(false);
  const [isProhibited, setIsProhibited] = useState(false);
  const [isSeaCargoOnly, setIsSeaCargoOnly] = useState(false);
  const [prohibitedReason, setProhibitedReason] = useState("");
  const [intakeNotes, setIntakeNotes] = useState("");
  const [scannerMode, setScannerMode] = useState(true);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraMessage, setCameraMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
    parcelId?: string;
  } | null>(null);

  const trackingInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const detection = detectCarrierFromTracking(trackingNumber);

  function updateTracking(raw: string) {
    const upper = raw.toUpperCase();
    setTrackingNumber(upper);
    const hit = detectCarrierFromTracking(upper);
    if (hit.carrier !== "Unknown" && hit.confidence !== "LOW") {
      setCarrier(hit.carrier);
    }
  }

  useEffect(() => {
    if (scannerMode) {
      trackingInputRef.current?.focus();
    }
  }, [scannerMode]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }

  async function startCameraScanner() {
    setCameraMessage(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraMessage(
        "Browser camera API unavailable here. Use USB handheld scanner wedge mode or tap a sample barcode.",
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      const DetectorCtor = (
        window as unknown as {
          BarcodeDetector?: new (opts: { formats: string[] }) => BarcodeDetectorLike;
        }
      ).BarcodeDetector;

      if (!DetectorCtor) {
        setCameraMessage(
          "Live camera preview active, but native BarcodeDetector is unsupported in this browser. Enter barcode manually or use a USB wedge scanner.",
        );
        return;
      }

      const detector = new DetectorCtor({
        formats: ["code_128", "code_39", "qr_code", "ean_13", "itf"],
      });

      const poll = async () => {
        if (!streamRef.current || !videoRef.current) return;
        try {
          const codes = await detector.detect(videoRef.current);
          const hit = codes[0]?.rawValue?.trim();
          if (hit) {
            updateTracking(hit);
            stopCamera();
            setCameraMessage(`Scanned: ${hit.toUpperCase()}`);
            return;
          }
        } catch {
          // Continue scanning
        }
        requestAnimationFrame(() => void poll());
      };
      void poll();
    } catch {
      setCameraMessage(
        "Camera permission declined or no webcam detected. USB wedge auto-focus and manual entry remain active.",
      );
    }
  }

  function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    Array.from(files)
      .slice(0, 4)
      .forEach((file) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = typeof reader.result === "string" ? reader.result : null;
          if (result) {
            setSelectedPhotos((prev) => [...prev.slice(0, 5), result]);
          }
        };
        reader.readAsDataURL(file);
      });
  }

  const volWeight = calculateVolumetricWeightLbs(
    Number(lengthIn) || 0,
    Number(widthIn) || 0,
    Number(heightIn) || 0,
  );
  const actWeight = Number(actualWeightLbs) || 0;
  const chargeableWeight = Math.max(volWeight, actWeight);

  const canSubmit = role === "warehouse_staff" || role === "admin";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/parcels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          suiteId,
          trackingNumber,
          carrier,
          merchantName,
          description,
          declaredValueUsd: Number(declaredValueUsd) || 0,
          actualWeightLbs: Number(actualWeightLbs),
          lengthIn: Number(lengthIn),
          widthIn: Number(widthIn),
          heightIn: Number(heightIn),
          rackBinCode,
          intakePhotoUrls: selectedPhotos,
          isProhibited,
          prohibitedReason: isProhibited ? prohibitedReason : undefined,
          isSeaCargoOnly: isProhibited || isSeaCargoOnly,
          isFragile,
          damagedOnArrival,
          condition: damagedOnArrival ? "DAMAGED_ON_ARRIVAL" : condition,
          intakeNotes: intakeNotes || undefined,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        parcel?: WarehouseParcel;
      };
      if (!res.ok) {
        setFeedback({ type: "error", message: data.error ?? "Intake failed." });
        return;
      }
      if (data.parcel) {
        setParcels((prev) => [data.parcel!, ...prev]);
        setFeedback({
          type: "success",
          message: `Logged ${data.parcel.trackingNumber} for ${data.parcel.suiteId} at ${data.parcel.rackBinCode} (${data.parcel.chargeableWeightLbs.toFixed(2)} lbs chargeable).`,
          parcelId: data.parcel.id,
        });
        setTrackingNumber("");
        setMerchantName("");
        setDescription("");
        setIntakeNotes("");
        setProhibitedReason("");
        if (scannerMode) trackingInputRef.current?.focus();
      }
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0f223d]">
            Warehouse Barcode &amp; Photo Intake
          </h1>
          <p className="mt-1 text-sm text-[#5b6472]">
            Scan USPS, UPS, FedEx, DHL, or Amazon TBA labels, upload inspection photos, flag hazmat/damage, and print 4×6&quot; rack bin stickers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setScannerMode((v) => !v)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              scannerMode
                ? "border-[#0f223d] bg-[#0f223d] text-white"
                : "border-[#e4e1d9] bg-white text-[#3d4654]"
            }`}
          >
            <ScanBarcode className="h-3.5 w-3.5" />
            USB Wedge Auto-Focus: {scannerMode ? "ON" : "OFF"}
          </button>
          <button
            type="button"
            onClick={cameraActive ? stopCamera : startCameraScanner}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#d95d24] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#be4d1a]"
          >
            <Camera className="h-3.5 w-3.5" />
            {cameraActive ? "Stop Camera" : "Live Camera Scan"}
          </button>
        </div>
      </div>

      {!canSubmit && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          Viewing as <strong>Customer</strong>. Switch to <strong>Warehouse</strong> or{" "}
          <strong>Admin</strong> in the top banner to log incoming parcels.
        </div>
      )}

      {cameraActive && (
        <div className="card-surface overflow-hidden p-4">
          <div className="relative mx-auto max-w-md overflow-hidden rounded-xl bg-black">
            <video ref={videoRef} className="w-full" playsInline muted />
            <div className="pointer-events-none absolute inset-x-8 top-1/2 h-0.5 -translate-y-1/2 bg-[#d95d24] shadow-[0_0_12px_#d95d24]" />
          </div>
        </div>
      )}

      {cameraMessage && (
        <div className="rounded-xl border border-cyan-200 bg-cyan-50 px-4 py-2.5 text-xs font-medium text-cyan-900">
          {cameraMessage}
        </div>
      )}

      {feedback && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-red-200 bg-red-50 text-red-900"
          }`}
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" />
            {feedback.message}
          </span>
          {feedback.parcelId && (
            <Link
              href={`/warehouse/labels/parcel/${feedback.parcelId}`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f223d] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1d3659]"
            >
              <Printer className="h-3.5 w-3.5" />
              Print 4×6&quot; Bin Sticker
            </Link>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} className="card-surface space-y-5 p-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="text-xs font-semibold text-[#0f223d]">
              Customer Suite ID
            </label>
            <select
              value={suiteId}
              onChange={(e) => setSuiteId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 font-mono text-sm"
            >
              {customers.map((c) => (
                <option key={c.userId} value={c.suiteId}>
                  {c.suiteId} — {c.fullName}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="intake-tracking"
                className="text-xs font-semibold text-[#0f223d]"
              >
                Tracking Barcode (Scan or Type)
              </label>
              {trackingNumber && (
                <span
                  className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                    detection.carrier !== "Unknown"
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {detection.carrier !== "Unknown"
                    ? `Detected: ${detection.carrier} (${detection.patternLabel})`
                    : "Unrecognized pattern"}
                </span>
              )}
            </div>
            <input
              ref={trackingInputRef}
              id="intake-tracking"
              required
              value={trackingNumber}
              onChange={(e) => updateTracking(e.target.value)}
              placeholder="Scan 1Z..., TBA..., 9400..., FedEx 12-digit, or DHL 10-digit"
              className="mt-1 w-full rounded-lg border border-[#0f223d]/30 bg-white px-3 py-2 font-mono text-sm outline-none focus:border-[#d95d24]"
            />
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-semibold text-[#7c8594]">
                Quick scan test:
              </span>
              {SAMPLE_BARCODES.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => updateTracking(code)}
                  className="cursor-pointer rounded bg-[#f2f0ea] px-1.5 py-0.5 font-mono text-[10px] text-[#3d4654] hover:bg-[#e4e1d9]"
                >
                  {code.slice(0, 10)}…
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-[#0f223d]">Carrier</label>
            <input
              required
              value={carrier}
              onChange={(e) => setCarrier(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-[#0f223d]">Merchant</label>
            <input
              required
              value={merchantName}
              onChange={(e) => setMerchantName(e.target.value)}
              placeholder="e.g., Amazon US, Nike"
              className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-[#0f223d]">
              Rack Bin Location
            </label>
            <input
              required
              value={rackBinCode}
              onChange={(e) => setRackBinCode(e.target.value.toUpperCase())}
              placeholder="RACK-A-08"
              className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 font-mono text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="text-xs font-semibold text-[#0f223d]">
              Contents Description
            </label>
            <input
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g., Running Shoes US 10, Electronics, Apparel"
              className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-[#0f223d]">
              Declared Value (USD)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={declaredValueUsd}
              onChange={(e) => setDeclaredValueUsd(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 font-mono text-sm"
            />
          </div>
        </div>

        {/* Dimensions & Chargeable Weight Preview */}
        <div className="grid gap-4 rounded-xl border border-[#e4e1d9] bg-[#faf9f6] p-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="text-[11px] font-semibold text-[#5b6472]">
              Actual (lbs)
            </label>
            <input
              type="number"
              step="0.1"
              required
              value={actualWeightLbs}
              onChange={(e) => setActualWeightLbs(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-white px-2.5 py-1.5 font-mono text-sm"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#5b6472]">
              Length (in)
            </label>
            <input
              type="number"
              step="0.5"
              required
              value={lengthIn}
              onChange={(e) => setLengthIn(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-white px-2.5 py-1.5 font-mono text-sm"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#5b6472]">
              Width (in)
            </label>
            <input
              type="number"
              step="0.5"
              required
              value={widthIn}
              onChange={(e) => setWidthIn(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-white px-2.5 py-1.5 font-mono text-sm"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#5b6472]">
              Height (in)
            </label>
            <input
              type="number"
              step="0.5"
              required
              value={heightIn}
              onChange={(e) => setHeightIn(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-white px-2.5 py-1.5 font-mono text-sm"
            />
          </div>
          <div className="flex flex-col justify-center rounded-lg bg-[#0f223d] px-3 py-2 text-white">
            <span className="text-[10px] tracking-wider text-slate-300 uppercase">
              Chargeable Weight
            </span>
            <span className="font-mono text-lg font-bold text-[#f29164]">
              {chargeableWeight.toFixed(2)} lbs
            </span>
            <span className="font-mono text-[10px] text-slate-300">
              Vol: {volWeight.toFixed(2)} lbs
            </span>
          </div>
        </div>

        {/* Multi-Photo Upload & Presets */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-semibold text-[#0f223d]">
              Inspection Photos ({selectedPhotos.length}/6)
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#e4e1d9] bg-white px-3 py-1.5 text-xs font-semibold text-[#0f223d] hover:bg-[#f7f6f2]">
              <Upload className="h-3.5 w-3.5 text-[#d95d24]" />
              Upload / Take Photo
              <input
                type="file"
                accept="image/*"
                multiple
                capture="environment"
                onChange={handlePhotoUpload}
                className="hidden"
              />
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            {PHOTO_PRESETS.map((preset) => {
              const active = selectedPhotos.includes(preset.url);
              return (
                <button
                  key={preset.url}
                  type="button"
                  onClick={() =>
                    setSelectedPhotos((prev) =>
                      prev.includes(preset.url)
                        ? prev.filter((u) => u !== preset.url)
                        : [...prev.slice(0, 5), preset.url],
                    )
                  }
                  className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                    active
                      ? "border-[#d95d24] bg-orange-50 text-[#be4d1a]"
                      : "border-[#e4e1d9] bg-white text-[#5b6472]"
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
          {selectedPhotos.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {selectedPhotos.map((url, idx) => (
                <div
                  key={`${url.slice(0, 24)}-${idx}`}
                  className="relative h-16 w-16 overflow-hidden rounded-lg border border-[#e4e1d9]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt={`Intake ${idx + 1}`} className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedPhotos((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="absolute top-0.5 right-0.5 cursor-pointer rounded-full bg-black/70 p-0.5 text-white"
                    aria-label="Remove photo"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Condition, Hazmat & Sea-Only Hold */}
        <div className="grid gap-4 rounded-xl border border-[#e4e1d9] bg-[#faf9f6] p-4 sm:grid-cols-2">
          <div>
            <label className="text-xs font-semibold text-[#0f223d]">
              Box Condition on Arrival
            </label>
            <select
              value={condition}
              onChange={(e) => {
                const next = e.target.value as ParcelCondition;
                setCondition(next);
                if (next === "DAMAGED_ON_ARRIVAL") setDamagedOnArrival(true);
              }}
              className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-white px-3 py-2 text-sm"
            >
              <option value="INTACT">Intact — Ready for Storage</option>
              <option value="REPACK_RECOMMENDED">Repack Recommended (Oversized)</option>
              <option value="OPENED_BY_CARRIER">Opened / Resealed by Carrier</option>
              <option value="WET_OR_CRUSHED">Wet / Crushed Outer Box</option>
              <option value="DAMAGED_ON_ARRIVAL">Damaged on Arrival (Hold)</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-[#0f223d]">
              Condition / Inspection Notes
            </label>
            <input
              value={intakeNotes}
              onChange={(e) => setIntakeNotes(e.target.value)}
              placeholder="Corner dent, sealed battery, bubble wrapped..."
              className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-white px-3 py-2 text-sm"
            />
          </div>
          <div className="flex flex-wrap gap-4 sm:col-span-2">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0f223d]">
              <input
                type="checkbox"
                checked={isFragile}
                onChange={(e) => setIsFragile(e.target.checked)}
              />
              Fragile / Glass
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-red-700">
              <input
                type="checkbox"
                checked={damagedOnArrival}
                onChange={(e) => setDamagedOnArrival(e.target.checked)}
              />
              Damaged on Arrival (Auto-HOLD)
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-amber-800">
              <input
                type="checkbox"
                checked={isProhibited}
                onChange={(e) => {
                  setIsProhibited(e.target.checked);
                  if (e.target.checked) setIsSeaCargoOnly(true);
                }}
              />
              <AlertTriangle className="h-3.5 w-3.5" />
              Prohibited / Hazmat (Perfume/Aerosol/Li-Ion)
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0e7490]">
              <input
                type="checkbox"
                checked={isSeaCargoOnly}
                onChange={(e) => setIsSeaCargoOnly(e.target.checked)}
              />
              <Ship className="h-3.5 w-3.5" />
              Route to Sea Cargo Only
            </label>
          </div>
          {isProhibited && (
            <div className="sm:col-span-2">
              <input
                value={prohibitedReason}
                onChange={(e) => setProhibitedReason(e.target.value)}
                placeholder="Reason (e.g., Flammable alcohol fragrance — IATA restricted, allowed via Sea Cargo)"
                className="w-full rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950"
              />
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={busy || !canSubmit}
          className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#0f223d] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1d3659] disabled:opacity-50"
        >
          <PackageCheck className="h-4 w-4 text-[#f29164]" />
          {busy ? "Logging Parcel…" : "Log Parcel & Trigger Customer Alert"}
        </button>
      </form>

      {/* Recently Logged Queue with Print Bin Sticker Action */}
      <div className="card-surface overflow-hidden">
        <div className="border-b border-[#e4e1d9] px-5 py-4">
          <h2 className="text-base font-bold text-[#0f223d]">
            Warehouse Receiving Ledger ({parcels.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#faf9f6] text-[10px] font-bold tracking-wider text-[#7c8594] uppercase">
              <tr>
                <th className="px-4 py-3">Suite / Bin</th>
                <th className="px-4 py-3">Tracking / Carrier</th>
                <th className="px-4 py-3">Contents</th>
                <th className="px-4 py-3">Weight (Chg)</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Thermal Label</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e4e1d9]">
              {parcels.map((p) => (
                <tr key={p.id} className="hover:bg-[#faf9f6]">
                  <td className="px-4 py-3">
                    <div className="font-mono font-bold text-[#0f223d]">
                      {p.suiteId}
                    </div>
                    <div className="font-mono text-[11px] text-[#5b6472]">
                      {p.rackBinCode}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-mono font-semibold text-[#0f223d]">
                      {p.trackingNumber}
                    </div>
                    <div className="text-[11px] text-[#5b6472]">{p.carrier}</div>
                  </td>
                  <td className="max-w-xs px-4 py-3">
                    <div className="truncate font-medium text-[#0f223d]">
                      {p.merchantName}: {p.description}
                    </div>
                    <div className="flex flex-wrap gap-1 pt-1">
                      {p.isSeaCargoOnly && (
                        <span className="rounded bg-cyan-50 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-800">
                          Sea Only
                        </span>
                      )}
                      {p.damagedOnArrival && (
                        <span className="rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-semibold text-red-700">
                          Damaged
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono font-semibold text-[#0f223d]">
                    {p.chargeableWeightLbs.toFixed(2)} lbs
                    <div className="text-[10px] font-normal text-[#5b6472]">
                      {p.lengthIn}×{p.widthIn}×{p.heightIn}&quot;
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={p.status} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/warehouse/labels/parcel/${p.id}`}
                      className="inline-flex items-center gap-1 rounded-md border border-[#e4e1d9] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#0f223d] hover:border-[#0f223d]"
                    >
                      <Printer className="h-3 w-3 text-[#d95d24]" />
                      4×6 Bin
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
