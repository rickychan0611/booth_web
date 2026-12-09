"use client";

import { LockOpen } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

type GtagWindow = Window & { gtag?: (...args: unknown[]) => void };

function trackEvent(name: string, params: Record<string, unknown>) {
  (window as GtagWindow).gtag?.("event", name, params);
}

export function GalleryUnlockCard({
  eventId,
  hiddenSessionCount,
  onUnlocked,
}: {
  eventId: string;
  hiddenSessionCount: number;
  onUnlocked: () => void;
}) {
  const [email, setEmail] = useState("");
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    trackEvent("gallery_unlock_view", { event_id: eventId });
  }, [eventId]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setError("");

    try {
      const response = await fetch(`/api/gallery/event/${eventId}/unlock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, marketingOptIn }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(response.status === 400 ? "Please enter a valid email address." : data.error ?? "Could not unlock the gallery");
      }

      trackEvent("gallery_unlock_submit", { event_id: eventId, marketing_opt_in: marketingOptIn });
      onUnlocked();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not unlock the gallery");
      setIsSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={(event) => void submit(event)}
      className="w-full max-w-sm rounded-2xl bg-white p-5 text-center shadow-2xl ring-1 ring-black/5 sm:p-6"
    >
      <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-amber-100 text-amber-600">
        <LockOpen size={22} />
      </div>
      <h2 className="mt-3 text-xl font-extrabold leading-tight text-neutral-950 sm:text-2xl">
        The Fun Doesn&apos;t Stop Here!
      </h2>
      <p className="mt-2 text-sm leading-6 text-neutral-600">
        Find your friends, discover more fun moments, and relive the event. Enter your email to unlock the
        full photo gallery for free!
      </p>
      {hiddenSessionCount > 0 ? (
        <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-amber-700">
          {hiddenSessionCount} more photo session{hiddenSessionCount === 1 ? "" : "s"} waiting
        </p>
      ) : null}

      <label className="mt-4 block text-left">
        <span className="sr-only">Email address</span>
        <input
          type="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="Enter your email address"
          autoComplete="email"
          inputMode="email"
          disabled={isSubmitting}
          className="h-12 w-full rounded-xl border border-neutral-300 px-4 text-base outline-none focus:border-neutral-950 disabled:opacity-60"
        />
      </label>

      <label className="mt-3 flex items-start gap-2 text-left text-xs leading-5 text-neutral-600">
        <input
          type="checkbox"
          checked={marketingOptIn}
          onChange={(event) => setMarketingOptIn(event.target.checked)}
          disabled={isSubmitting}
          className="mt-0.5 h-4 w-4 shrink-0 accent-neutral-950"
        />
        <span>Send me Vibo photo booth offers and event ideas (optional, unsubscribe anytime).</span>
      </label>

      {error ? <p className="mt-3 rounded-lg bg-rose-50 p-2 text-sm text-rose-800">{error}</p> : null}

      <button
        type="submit"
        disabled={isSubmitting}
        className="mt-4 h-12 w-full rounded-xl bg-neutral-950 text-base font-bold text-white transition-colors hover:bg-neutral-800 disabled:opacity-60"
      >
        {isSubmitting ? "Unlocking..." : "Unlock Full Gallery"}
      </button>

      <p className="mt-3 text-xs text-neutral-500">
        <span aria-hidden="true">🎁</span> Get <strong className="font-bold text-neutral-900">20% OFF</strong> your
        next booking with this email!
      </p>
    </form>
  );
}
