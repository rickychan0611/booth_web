"use client";

import { ChevronLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { trackGaEvent, trackMetaEvent } from "@/lib/tracking";

export function GalleryUnlockCard({
  eventId,
  sourcePhotoNumber,
  onUnlocked,
}: {
  eventId: string;
  /** The guest photo page they came from, if known. */
  sourcePhotoNumber?: number;
  onUnlocked: () => void;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    trackGaEvent("gallery_unlock_view", { event_id: eventId });
  }, [eventId]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setError("");

    try {
      const response = await fetch(`/api/gallery/event/${eventId}/unlock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, sourcePhotoNumber }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          response.status === 400 ? "Please enter a valid email address." : data.error ?? "Something went wrong. Please try again.",
        );
      }

      trackGaEvent("gallery_unlock_submit", { event_id: eventId });
      trackMetaEvent("CompleteRegistration", { content_name: "Event gallery unlock" });
      onUnlocked();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Something went wrong. Please try again.");
      setIsSubmitting(false);
    }
  }

  // Back to where they came from (usually their own photo page); home if opened directly.
  function close() {
    if (window.history.length > 1) router.back();
    else router.push("/");
  }

  return (
    <form
      onSubmit={(event) => void submit(event)}
      className="relative w-full max-w-sm rounded-2xl bg-white p-5 text-center shadow-2xl ring-1 ring-black/5 sm:p-6"
    >
      <div className="-ml-2 -mt-2 flex justify-start sm:-ml-3 sm:-mt-3">
        <button
          type="button"
          onClick={close}
          aria-label="Go back"
          className="inline-flex h-10 items-center gap-0.5 rounded-full pl-1 pr-3 text-sm font-semibold text-neutral-950 transition-colors hover:bg-neutral-100"
        >
          <ChevronLeft size={20} />
          Back
        </button>
      </div>
      <h2 className="text-xl font-extrabold leading-tight text-neutral-950 sm:text-2xl">
        The Fun Doesn&apos;t Stop Here!
      </h2>
      <p className="mt-2 text-sm leading-6 text-neutral-600">
        Find your friends and relive the event! Please enter your email address to continue.
      </p>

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

      {error ? <p className="mt-3 rounded-lg bg-rose-50 p-2 text-sm text-rose-800">{error}</p> : null}

      <button
        type="submit"
        disabled={isSubmitting}
        className="mt-3 h-12 w-full rounded-xl bg-neutral-950 text-base font-bold text-white transition-colors hover:bg-neutral-800 disabled:opacity-60"
      >
        {isSubmitting ? "One moment..." : "Continue to Gallery"}
      </button>

      <hr className="mt-5 border-neutral-200" />

      <p className="mt-4 text-xs leading-5 text-neutral-500">
        <span aria-hidden="true">🎁</span> You&apos;ll automatically receive{" "}
        <strong className="font-bold text-neutral-900">20% OFF</strong> your next booking when you use this email.
      </p>
    </form>
  );
}
