import { useEffect, useState, type ComponentType } from "react";
import RenderBoundary from "./RenderBoundary";

interface Props<P extends object> {
  label: string;
  load: () => Promise<{ default: ComponentType<P> }>;
  tableProps: P;
}

// Keep the native modal and its focused close button mounted during loading.
// Commit as soon as the module resolves, without a Suspense fallback delay.
function TableContent<P extends object>({ label, load, tableProps }: Props<P>) {
  const [Table, setTable] = useState<ComponentType<P>>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    load().then(
      (module) => {
        if (active) setTable(() => module.default);
      },
      () => {
        if (active) setFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, [load]);
  if (failed) throw new Error("Unable to load table");
  if (!Table) return <p role="status" className="p-4">Loading {label}...</p>;
  return <Table {...tableProps} />;
}

export default function DeferredTable<P extends object>(props: Props<P>) {
  return (
    <RenderBoundary area={props.label}>
      <TableContent {...props} />
    </RenderBoundary>
  );
}
