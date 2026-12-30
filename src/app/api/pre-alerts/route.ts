import { NextResponse } from "next/server";
import {
  createExpectedPackage,
  getActiveSessionContext,
  listExpectedPackages,
} from "@/lib/data/store";
import { preAlertSchema } from "@/lib/validation/schemas";

export async function GET() {
  const session = await getActiveSessionContext();
  const preAlerts =
    session.role === "customer"
      ? listExpectedPackages(session.userId)
      : listExpectedPackages();
  return NextResponse.json({ preAlerts });
}

export async function POST(request: Request) {
  const session = await getActiveSessionContext();
  const body = await request.json().catch(() => null);
  const parsed = preAlertSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid pre-alert details", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const preAlert = createExpectedPackage({
    customerId: session.userId,
    suiteId: session.suiteId,
    ...parsed.data,
  });

  return NextResponse.json({ preAlert }, { status: 201 });
}
