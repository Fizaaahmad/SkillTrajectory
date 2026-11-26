import { checkBackend } from "@/lib/health";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const health = await checkBackend(
    process.env.BACKEND_URL ?? "http://127.0.0.1:8000",
    fetch,
    request.signal,
  );
  return Response.json(health, {
    status: health.status === "ready" ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}
