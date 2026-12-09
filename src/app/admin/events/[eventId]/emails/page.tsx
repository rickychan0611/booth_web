import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getAdminUser } from "@/lib/auth/admin";
import { createServiceClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation";

export const metadata: Metadata = {
  title: "Gallery emails",
  robots: { index: false, follow: false },
};

type EmailsPageProps = {
  params: Promise<{ eventId: string }>;
};

const dateFormat = new Intl.DateTimeFormat("en-CA", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Vancouver",
});

export default async function GalleryEmailsPage({ params }: EmailsPageProps) {
  const { eventId } = await params;
  if (!(await getAdminUser())) {
    redirect(`/admin/login?returnTo=${encodeURIComponent(`/admin/events/${eventId}/emails`)}`);
  }
  if (!uuidSchema.safeParse(eventId).success) notFound();

  const supabase = createServiceClient();
  const [eventResult, leadsResult] = await Promise.all([
    supabase.from("events").select("id, name").eq("id", eventId).maybeSingle(),
    supabase
      .from("gallery_leads")
      .select("*")
      .eq("event_id", eventId)
      .order("created_at", { ascending: false }),
  ]);
  if (!eventResult.data) notFound();

  const leads = (leadsResult.data ?? []) as { email: string; created_at: string; source_photo_number?: number | null }[];

  return (
    <main className="min-h-screen bg-neutral-100 px-4 py-8 text-neutral-950">
      <div className="mx-auto max-w-3xl">
        <Link href="/admin/events" className="text-sm font-semibold text-neutral-600 underline underline-offset-4">
          ← Events
        </Link>
        <header className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-rose-600">Gallery emails</p>
            <h1 className="text-3xl font-bold">{eventResult.data.name}</h1>
            <p className="mt-2 text-neutral-600">
              {leads.length} email{leads.length === 1 ? "" : "s"}
            </p>
          </div>
          {leads.length ? (
            <a
              href={`/api/admin/gallery-leads?eventId=${eventId}&format=csv`}
              className="rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm font-semibold"
            >
              Download CSV
            </a>
          ) : null}
        </header>

        {leadsResult.error ? (
          <p className="mt-6 rounded-md bg-rose-50 p-4 text-sm text-rose-800">
            Could not load emails: {leadsResult.error.message}. Has migration 0006_gallery_leads.sql been run?
          </p>
        ) : null}

        <section className={leadsResult.error ? "hidden" : "mt-6 overflow-hidden rounded-md bg-white shadow-sm"}>
          {leads.length === 0 ? (
            <p className="p-4 text-sm text-neutral-500">No one has entered an email for this event yet.</p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-neutral-200 bg-neutral-50 text-xs uppercase tracking-wide text-neutral-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Email</th>
                  <th className="px-4 py-3 font-semibold">From photo</th>
                  <th className="px-4 py-3 font-semibold">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {leads.map((lead) => (
                  <tr key={lead.email}>
                    <td className="break-all px-4 py-3 font-medium">
                      <a href={`mailto:${lead.email}`} className="hover:underline">{lead.email}</a>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-semibold">
                      {lead.source_photo_number ? `#${lead.source_photo_number}` : <span className="font-normal text-neutral-400">—</span>}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-neutral-600">
                      {dateFormat.format(new Date(lead.created_at))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </main>
  );
}
