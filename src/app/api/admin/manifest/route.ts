import { NextResponse } from "next/server";
import { buildManifestCsv, getActiveSessionContext } from "@/lib/data/store";

export async function GET() {
  const session = await getActiveSessionContext();
  if (session.role !== "admin" && session.role !== "warehouse_staff") {
    return NextResponse.json(
      { error: "Unauthorized manifest export." },
      { status: 403 },
    );
  }

  const csv = buildManifestCsv();
  const dateTag = new Date().toISOString().slice(0, 10);

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="manilaport-manifest-${dateTag}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
