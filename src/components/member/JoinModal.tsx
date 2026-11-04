"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { RegisterForm } from "./RegisterForm";

/**
 * The join wizard in a modal. Uses the native <dialog>: focus trapping, Esc to
 * close and the inert background come from the browser.
 */
export function JoinModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const t = useTranslations("member");
  const ref = useRef<HTMLDialogElement>(null);

  // Sync the open prop with the dialog (an external system, hence the effect).
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby="join-modal-title"
      // Esc fires "cancel"; keep React state in step with the dialog.
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      // A click on the backdrop lands on the <dialog> element itself.
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className="m-auto max-h-[92vh] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-2xl bg-white p-0 shadow-2xl backdrop:bg-black/50"
    >
      <div className="relative px-5 py-6 sm:px-8 sm:py-8">
        <button
          type="button"
          onClick={onClose}
          aria-label={t("register.close")}
          className="absolute right-3 top-3 rounded-full p-2 text-neutral-500 transition hover:bg-neutral-100"
        >
          <X className="h-5 w-5" />
        </button>
        <h1
          id="join-modal-title"
          className="mb-6 pr-10 font-serif text-3xl font-bold text-brand-700"
        >
          {t("register.title")}
        </h1>
        {/* Mounted only while open, so the wizard starts fresh every time. */}
        {open && <RegisterForm defaultType="associate" onNavigate={onClose} />}
      </div>
    </dialog>
  );
}
