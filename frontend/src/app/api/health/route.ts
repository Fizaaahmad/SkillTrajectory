import { checkBackend } from "@/lib/health";

export const dynamic = "force-dynamic";

export async function GET() {
  const health = await checkBackend(
    process.env.BACKEND_URL ?? "http://localhost:8000",
  );
  return Response.json(health, {
    status: health.status === "ready" ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}
