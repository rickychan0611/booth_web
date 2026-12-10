"use client";

import { Hash, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { readEventBranding } from "@/lib/events/branding";
import { buildShareCaption, eventHashtag, normalizeHashtag, toHashtag } from "@/lib/social";
import type { EventRow } from "@/types/database";

/**
 * Admin: "Event hashtag" button + modal. The hashtag goes into guests' share captions; it is
 * stored in events.branding.eventHashtag and defaults to one built from the event name.
 */
export function EventHashtagButton({
  event,
  onSaved,
}: {
  event: Pick<EventRow, "id" | "name" | "branding">;
  onSaved: () => void | Promise<void>;
}) {
  const override = readEventBranding(event.branding).eventHashtag ?? "";
  const defaultTag = toHashtag(event.name);
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState(override);
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const previewTag = eventHashtag(event.name, input);
  const isInvalid = Boolean(input.replace(/[\s#]/g, "")) && !normalizeHashtag(input);

  function open() {
    setInput(override);
    setError("");
    setIsOpen(true);
  }

  async function save(hashtag: string) {
    setIsSaving(true);
    setError("");
    try {
      const response = await fetch(`/api/events/${event.id}/hashtag`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hashtag }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Unable to save hashtag");
      setIsOpen(false);
      await onSaved();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to save hashtag");
    } finally {
      setIsSaving(false);
    }
  }

  function submit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    void save(input);
  }

  return (
    <>
      <button
        type="button"
        onClick={open}
        title={`Share caption hashtag: #${eventHashtag(event.name, override) ?? ""}`}
        className="inline-flex items-center gap-2 rounded-md border border-neutral-300 px-3 py-2 text-sm font-semibold"
      >
        <Hash size={16} />
        Event hashtag
      </button>

      {isOpen ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 px-4 backdrop-blur-sm">
          <form onSubmit={submit} className="w-full max-w-md rounded-md bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold">Event hashtag</h2>
                <p className="mt-1 text-sm text-neutral-600">
                  Added to the caption guests share from their photo page. Leave empty to use the
                  event name.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            <label className="mt-5 grid gap-2 text-sm font-semibold text-neutral-700">
              Hashtag
              <div className="flex h-11 items-center rounded-md border border-neutral-300 px-3 focus-within:border-neutral-950">
                <span className="text-base text-neutral-400">#</span>
                <input
                  value={input.replace(/^#+/, "")}
                  onChange={(changeEvent) => setInput(changeEvent.target.value)}
                  autoFocus
                  maxLength={100}
                  autoCapitalize="off"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder={defaultTag ?? "EventName2026"}
                  className="h-full min-w-0 flex-1 pl-0.5 text-base outline-none"
                />
              </div>
            </label>
            <p className="mt-3 rounded-md bg-neutral-100 p-3 text-sm text-neutral-700">
              <span className="block text-xs font-semibold uppercase tracking-wide text-neutral-500">
                Caption preview
              </span>
              {buildShareCaption({ eventName: event.name, hashtag: previewTag })}
            </p>
            {isInvalid ? (
              <p className="mt-3 text-sm text-rose-700">Use letters and numbers only.</p>
            ) : null}
            {error ? <p className="mt-3 rounded-md bg-rose-50 p-3 text-sm text-rose-800">{error}</p> : null}
            <div className="mt-5 flex flex-wrap gap-2">
              <Button type="submit" disabled={isSaving || isInvalid}>
                {isSaving ? "Saving..." : "Save hashtag"}
              </Button>
              {override ? (
                <Button type="button" variant="secondary" disabled={isSaving} onClick={() => void save("")}>
                  Use event name
                </Button>
              ) : null}
              <Button type="button" variant="secondary" onClick={() => setIsOpen(false)}>
                Cancel
              </Button>
            </div>
          </form>
        </div>
      ) : null}
    </>
  );
}
