"use client";

import * as React from "react";
import { X } from "lucide-react";

/** A native dialog: the browser keeps focus inside, closes it with Escape and restores focus after. */
export function Modal({
  title,
  busy = false,
  onClose,
  children,
}: {
  title: string;
  /** While something is being sent the dialog stays open */
  busy?: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const ref = React.useRef<HTMLDialogElement>(null);
  const titleId = React.useId();

  React.useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-lg border border-white/15 bg-[#12141C] p-5 text-neutral-200 backdrop:bg-black/80 sm:p-6"
    >
      <div className="flex items-start justify-between gap-4">
        <h2 id={titleId} className="font-display text-2xl font-bold uppercase leading-tight text-white">
          {title}
        </h2>
        <button
          type="button"
          aria-label="Tutup"
          disabled={busy}
          onClick={onClose}
          className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center text-neutral-400 hover:text-white disabled:opacity-50"
        >
          <X aria-hidden="true" className="h-5 w-5" />
        </button>
      </div>
      <div className="mt-4">{children}</div>
    </dialog>
  );
}
