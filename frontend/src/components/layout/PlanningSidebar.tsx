import type { ComponentProps, ReactNode } from "react";
import TripPlanner from "../trip/TripPlanner";

type Props = ComponentProps<typeof TripPlanner> & { children: ReactNode };

export default function PlanningSidebar({ children, ...trip }: Props) {
  return (
    <div className="planning-scroll h-full min-h-0 min-w-0 space-y-4 overflow-y-auto overscroll-contain p-4 [overflow-wrap:anywhere] lg:p-5">
      <TripPlanner {...trip} />
      {children}
    </div>
  );
}
