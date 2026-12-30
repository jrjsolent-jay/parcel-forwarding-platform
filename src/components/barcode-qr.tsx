"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { encodeCode39Bars } from "@/lib/domain/barcodes";

export function LinearBarcodeSvg({
  value,
  height = 56,
  showText = true,
  className = "",
}: {
  value: string;
  height?: number;
  showText?: boolean;
  className?: string;
}) {
  const { bars, totalWidth, encodedText } = encodeCode39Bars(value);

  return (
    <div className={`inline-flex flex-col items-center ${className}`}>
      <svg
        viewBox={`0 0 ${totalWidth} ${height}`}
        className="w-full max-w-full bg-white"
        role="img"
        aria-label={`Barcode ${encodedText}`}
        shapeRendering="crispEdges"
      >
        <rect x={0} y={0} width={totalWidth} height={height} fill="#ffffff" />
        {bars.map((bar, idx) => (
          <rect
            key={`${bar.x}-${idx}`}
            x={bar.x}
            y={2}
            width={bar.width}
            height={height - 4}
            fill="#000000"
          />
        ))}
      </svg>
      {showText && (
        <span className="mt-1 font-mono text-[11px] font-semibold tracking-widest text-black">
          {encodedText}
        </span>
      )}
    </div>
  );
}

export function QrCodeImage({
  value,
  size = 136,
  alt = "QR Code",
  className = "",
}: {
  value: string;
  size?: number;
  alt?: string;
  className?: string;
}) {
  const [dataUrl, setDataUrl] = useState<string>("");

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      width: size * 2,
      margin: 1,
      errorCorrectionLevel: "M",
      color: { dark: "#0f223d", light: "#ffffff" },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!dataUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`flex items-center justify-center rounded-lg border border-[#e4e1d9] bg-white text-[10px] font-mono text-[#7c8594] ${className}`}
      >
        QR…
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={dataUrl}
      width={size}
      height={size}
      alt={alt}
      className={`rounded-md bg-white ${className}`}
    />
  );
}
