import { NextResponse } from "next/server";
import {
  getActiveSessionContext,
  intakeNewParcel,
  listAllParcels,
  listParcelsForCustomer,
} from "@/lib/data/store";
import { intakeParcelSchema } from "@/lib/validation/schemas";

export async function GET() {
  const session = await getActiveSessionContext();
  const parcels =
    session.role === "customer"
      ? listParcelsForCustomer(session.userId)
      : listAllParcels();

  return NextResponse.json({ parcels, role: session.role });
}

export async function POST(request: Request) {
  const session = await getActiveSessionContext();
  if (session.role !== "warehouse_staff" && session.role !== "admin") {
    return NextResponse.json(
      { error: "Only warehouse staff or admins can log parcel intake." },
      { status: 403 },
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = intakeParcelSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid intake payload", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  try {
    const parcel = intakeNewParcel({
      ...parsed.data,
      actorId: session.userId,
      actorRole: session.role,
    });
    return NextResponse.json({ parcel }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to log parcel" },
      { status: 400 },
    );
  }
}
