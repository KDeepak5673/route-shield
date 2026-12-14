import { useState, type ComponentProps } from "react";
import { ListOrdered, X } from "lucide-react";
import { metric } from "../../utils/routePresentation";
import CheckpointPanel from "./CheckpointPanel";
import type CheckpointTable from "./CheckpointTable";
import DeferredTable from "../layout/DeferredTable";

const loadTable = () => import("./CheckpointTable");

export default function CheckpointTableDialog({
  route,
  selectedCheckpointId,
  onInspect,
}: ComponentProps<typeof CheckpointTable>) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-border text-sm font-semibold text-brand-primary hover:bg-app-background"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <ListOrdered size={17} aria-hidden />
        Checkpoint details ({route.checkpoints.length})
      </button>
      {open && (
        <CheckpointPanel
          wide
          titleId="checkpoint-table-title"
          onDismiss={() => setOpen(false)}
        >
          <header className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-4 py-3">
            <div>
              <h2
                id="checkpoint-table-title"
                className="text-lg font-semibold text-brand-primary"
              >
                Route checkpoints
              </h2>
              <p className="text-xs text-secondary">
                {route.name} &middot; {route.checkpoints.length} checkpoints
                &middot;{" "}
                {metric(route.checkpoint_interval_miles, " mi interval")}
              </p>
            </div>
            <button
              type="button"
              className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-slate-100"
              aria-label="Close checkpoint table"
              onClick={() => setOpen(false)}
            >
              <X size={18} aria-hidden />
            </button>
          </header>
          <p className="px-4 py-2 text-xs text-secondary">
            Select a point to inspect its arrival forecast and risk.
          </p>
          <DeferredTable
            label="checkpoint table"
            load={loadTable}
            tableProps={{
              route,
              selectedCheckpointId,
              onInspect: (id, point) => {
                setOpen(false);
                onInspect(id, point);
              },
            }}
          />
        </CheckpointPanel>
      )}
    </>
  );
}
