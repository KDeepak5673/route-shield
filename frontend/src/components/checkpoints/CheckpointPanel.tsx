import { useLayoutEffect, useRef, type ReactNode } from "react";

interface Props {
  titleId: string;
  children: ReactNode;
  onDismiss: () => void;
  docked?: boolean;
  wide?: boolean;
}
export default function CheckpointPanel({
  titleId,
  children,
  onDismiss,
  docked = false,
  wide = false,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const body = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const modal = dialog.current;
    const opener = document.activeElement;
    modal?.showModal();
    body.current?.querySelector("button")?.focus({ preventScroll: true });
    return () => {
      modal?.close();
      if (
        modal &&
        opener instanceof HTMLElement &&
        opener.isConnected &&
        !opener.closest("[hidden],dialog:not([open]),[inert]")
      )
        opener.focus({ preventScroll: true });
    };
  }, [docked]);
  const content = (
    <div
      ref={body}
      className="flex h-full min-h-0 flex-col overflow-hidden text-sm tabular-nums [overflow-wrap:anywhere]"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          onDismiss();
        }
      }}
    >
      {children}
    </div>
  );
  if (docked)
    return (
      <aside
        aria-labelledby={titleId}
        className="h-full w-[21rem] shrink-0 border-l border-border bg-surface"
      >
        {content}
      </aside>
    );
  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      className={
        "m-auto max-h-dvh w-full max-w-full overflow-hidden bg-surface text-ink shadow-xl backdrop:bg-brand-primary/50 sm:rounded-2xl " +
        (wide
          ? "h-fit sm:max-h-[90dvh] sm:w-[min(96vw,70rem)]"
          : "h-dvh sm:h-[min(92dvh,46rem)] sm:w-[28rem]")
      }
      style={{
        padding:
          "env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)",
      }}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onDismiss();
      }}
    >
      {content}
    </dialog>
  );
}
