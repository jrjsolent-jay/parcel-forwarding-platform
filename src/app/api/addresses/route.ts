import { NextResponse } from "next/server";
import {
  deletePhAddressForCustomer,
  getActiveSessionContext,
  listAddressesForCustomer,
  savePhAddressForCustomer,
  setDefaultPhAddressForCustomer,
} from "@/lib/data/store";
import { phAddressSchema } from "@/lib/validation/schemas";

export async function GET() {
  const session = await getActiveSessionContext();
  return NextResponse.json({
    addresses: listAddressesForCustomer(session.userId),
  });
}

export async function POST(request: Request) {
  const session = await getActiveSessionContext();
  const body = await request.json().catch(() => null);
  const parsed = phAddressSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid Philippine address", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const addresses = savePhAddressForCustomer(session.userId, parsed.data);
  return NextResponse.json({ addresses }, { status: 201 });
}

export async function PATCH(request: Request) {
  const session = await getActiveSessionContext();
  const body = (await request.json().catch(() => null)) as {
    addressId?: string;
    setDefault?: boolean;
  } | null;
  if (!body?.addressId) {
    return NextResponse.json({ error: "addressId is required" }, { status: 400 });
  }
  const addresses = setDefaultPhAddressForCustomer(
    session.userId,
    body.addressId,
  );
  return NextResponse.json({ addresses });
}

export async function DELETE(request: Request) {
  const session = await getActiveSessionContext();
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Address id required" }, { status: 400 });
  }
  const addresses = deletePhAddressForCustomer(session.userId, id);
  return NextResponse.json({ addresses });
}
