import { services } from "@/lib/services";
export const dynamic = "force-dynamic";
export function GET() {
  return Response.json(services, { headers: { "Cache-Control": "no-store" } });
}
