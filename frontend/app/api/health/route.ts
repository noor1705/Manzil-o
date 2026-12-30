import { NextResponse } from "next/server";
import { APP_VERSION } from "@/lib/version";

export const dynamic = "force-dynamic";

// Kubernetes liveness / readiness probe target. The version field lets you
// confirm a rolling update landed: curl http://<frontend>/api/health
export function GET() {
  return NextResponse.json(
    { status: "ok", version: APP_VERSION },
    { headers: { "Cache-Control": "no-store" } }
  );
}
