import { useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";
import { X } from "lucide-react";

interface Props {
  open: boolean;
  onDismiss: () => void;
  opener: RefObject<HTMLButtonElement | null>;
  children: ReactNode;
}

export default function MobileDrawer({
  open,
  onDismiss,
  opener,
  children,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const panel = dialog.current;
    if (!panel || !open) return;
    // Native modal dialogs contain focus and make the rest of the page inert.
    const trigger = opener.current;
    panel.showModal();
    return () => {
      panel.close();
      trigger?.focus({ preventScroll: true });
    };
  }, [open, opener]);

  return (
    <dialog
      id="planning-panel"
      ref={dialog}
      aria-labelledby="drawer-title"
      className="planning-drawer bg-surface text-ink shadow-xl backdrop:bg-brand-primary/50"
      onCancel={(event) => {
        event.preventDefault();
        onDismiss();
      }}
      onClick={(event) => {
        if (
          event.target === event.currentTarget &&
          event.clientX >= event.currentTarget.getBoundingClientRect().right
        )
          onDismiss();
      }}
    >
      <div className="flex h-full min-h-0 flex-col">
        <div className="flex shrink-0 items-center justify-between border-b border-border bg-app-background px-4 py-2">
          <h2 id="drawer-title" className="font-semibold">
            Trip planner and results
          </h2>
          <button
            type="button"
            aria-label="Close trip planner and results"
            className="grid size-11 place-items-center rounded-lg hover:bg-slate-200"
            onClick={onDismiss}
          >
            <X size={20} aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
