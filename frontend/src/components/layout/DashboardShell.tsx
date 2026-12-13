import {
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import AppHeader from "./AppHeader";
import MobileDrawer from "./MobileDrawer";

const desktopQuery = "(min-width: 64rem)";
function subscribe(notify: () => void) {
  const query = window.matchMedia(desktopQuery);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
}
function isDesktop() {
  return window.matchMedia(desktopQuery).matches;
}

interface Props {
  panel: (showMap: () => void) => ReactNode;
  children: ReactNode;
}

export default function DashboardShell({ panel, children }: Props) {
  const desktop = useSyncExternalStore(subscribe, isDesktop);
  const [expanded, setExpanded] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);

  const previousDesktop = useRef(desktop);
  useLayoutEffect(() => {
    // A breakpoint switch removes the old planning panel and its open dialogs.
    if (
      previousDesktop.current !== desktop &&
      document.activeElement === document.body &&
      !document.querySelector("dialog[open]") &&
      !document.fullscreenElement
    )
      trigger.current?.focus({ preventScroll: true });
    previousDesktop.current = desktop;
  }, [desktop]);
  if (desktop && drawerOpen) setDrawerOpen(false);

  function showMap() {
    setDrawerOpen(false);
  }

  return (
    <div className="flex h-screen h-dvh min-h-0 flex-col overflow-hidden bg-app-background">
      <AppHeader
        desktop={desktop}
        expanded={desktop ? expanded : drawerOpen}
        buttonRef={trigger}
        onToggle={() =>
          desktop ? setExpanded(!expanded) : setDrawerOpen(!drawerOpen)
        }
      />
      <main
        className="grid min-h-0 min-w-0 flex-1 grid-rows-[minmax(0,1fr)] overflow-hidden"
        style={{
          gridTemplateColumns:
            desktop && expanded ? "24rem minmax(0,1fr)" : "minmax(0,1fr)",
        }}
      >
        {desktop ? (
          <aside
            id="planning-panel"
            aria-label="Trip planner and results"
            hidden={!expanded}
            className="min-h-0 min-w-0 overflow-hidden border-r border-border bg-surface"
          >
            {panel(showMap)}
          </aside>
        ) : (
          <MobileDrawer
            open={drawerOpen}
            opener={trigger}
            onDismiss={() => setDrawerOpen(false)}
          >
            {panel(showMap)}
          </MobileDrawer>
        )}
        {children}
      </main>
    </div>
  );
}
