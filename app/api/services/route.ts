import { services } from "@/lib/services";
export const dynamic = "force-dynamic";
export function GET() {
  return Response.json(
    {
      ...services,
      pushKey: services.push ? process.env.WEB_PUSH_PUBLIC_KEY : "",
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
