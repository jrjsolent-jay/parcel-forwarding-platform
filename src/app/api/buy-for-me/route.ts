import { NextResponse } from "next/server";
import {
  createBuyForMeRequest,
  getActiveSessionContext,
  listBuyForMeRequests,
} from "@/lib/data/store";
import { buyForMeCreateSchema } from "@/lib/validation/schemas";

export async function GET() {
  const session = await getActiveSessionContext();
  const requests =
    session.role === "customer"
      ? listBuyForMeRequests(session.userId)
      : listBuyForMeRequests();
  return NextResponse.json({ requests });
}

export async function POST(request: Request) {
  const session = await getActiveSessionContext();
  const body = await request.json().catch(() => null);
  const parsed = buyForMeCreateSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid Buy-For-Me request", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const record = createBuyForMeRequest({
    customerId: session.userId,
    suiteId: session.suiteId,
    ...parsed.data,
  });

  return NextResponse.json({ request: record }, { status: 201 });
}
