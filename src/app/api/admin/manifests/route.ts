import { NextResponse } from "next/server";
import {
  createDispatchManifest,
  getActiveSessionContext,
  listManifests,
} from "@/lib/data/store";
import { manifestCreateSchema } from "@/lib/validation/schemas";

export async function GET() {
  const session = await getActiveSessionContext();
  if (session.role === "customer") {
    return NextResponse.json(
      { error: "Forbidden: ops role required." },
      { status: 403 },
    );
  }
  return NextResponse.json({ manifests: listManifests() });
}

export async function POST(request: Request) {
  const session = await getActiveSessionContext();
  if (session.role !== "admin") {
    return NextResponse.json(
      { error: "Forbidden: admin role required to create dispatch manifests." },
      { status: 403 },
    );
  }
  const body = await request.json().catch(() => null);
  const parsed = manifestCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid manifest payload", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }
  try {
    const manifest = createDispatchManifest({
      ...parsed.data,
      actorId: session.userId,
    });
    return NextResponse.json({ manifest }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create manifest" },
      { status: 400 },
    );
  }
}
