import { NextResponse } from "next/server";
import { getPublicTrackingInfo } from "@/lib/data/store";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code")?.trim();
  if (!code) {
    return NextResponse.json(
      { error: "Provide a tracking code query parameter." },
      { status: 400 },
    );
  }
  const info = getPublicTrackingInfo(code);
  if (!info) {
    return NextResponse.json(
      { error: `No shipment found matching ${code.toUpperCase()}.` },
      { status: 404 },
    );
  }
  return NextResponse.json({ shipment: info });
}
