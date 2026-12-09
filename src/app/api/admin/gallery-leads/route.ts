import { NextResponse } from "next/server";
import { handleRouteError, jsonError } from "@/lib/api";
import { getAdminUser } from "@/lib/auth/admin";
import { createServiceClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation";

type LeadRow = { event_id: string; email: string; created_at: string; source_photo_number?: number | null };

function csvCell(value: string | number) {
  return `"${String(value).replace(/"/g, '""')}"`;
}

/**
 * Admin only.
 * - No eventId: `{ counts: { [eventId]: number } }` for the events list.
 * - ?eventId=…: `{ leads: [...] }` newest first; add &format=csv to download.
 */
export async function GET(request: Request) {
  try {
    if (!(await getAdminUser())) return jsonError("Administrator sign-in required", 401);

    const url = new URL(request.url);
    const eventId = url.searchParams.get("eventId");
    const supabase = createServiceClient();

    if (!eventId) {
      const { data, error } = await supabase.from("gallery_leads").select("event_id");
      if (error) throw new Error(error.message);
      const counts: Record<string, number> = {};
      for (const row of data ?? []) counts[row.event_id] = (counts[row.event_id] ?? 0) + 1;
      return NextResponse.json({ counts });
    }

    uuidSchema.parse(eventId);
    const { data, error } = await supabase
      .from("gallery_leads")
      .select("*")
      .eq("event_id", eventId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    const leads = (data ?? []) as LeadRow[];

    if (url.searchParams.get("format") === "csv") {
      const rows = [
        ["Email", "From photo", "Time"],
        ...leads.map((lead) => [lead.email, lead.source_photo_number ?? "", lead.created_at]),
      ];
      return new NextResponse(rows.map((row) => row.map(csvCell).join(",")).join("\r\n"), {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="gallery-emails-${eventId}.csv"`,
          "Cache-Control": "private, no-store",
        },
      });
    }

    return NextResponse.json({ leads }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return handleRouteError(error);
  }
}
