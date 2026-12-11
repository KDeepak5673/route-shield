import { useQuery } from "@tanstack/react-query";
import {
  ShieldCheck,
  Server,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RefreshCw,
} from "lucide-react";

import { getBackendHealth } from "./services/health.service";

function App() {
  const { data, isPending, isError, isFetching, refetch } =
    useQuery({
      queryKey: ["backend-health"],
      queryFn: ({ signal }) => getBackendHealth(signal),
    });

  const isConnected = !isError && data?.status === "healthy";

  return (
    <main className="min-h-screen bg-slate-100 flex items-center justify-center p-6">
      <div className="w-full max-w-lg">
        <div className="rounded-2xl bg-white border border-slate-200 p-8 shadow-sm">
          <div className="flex items-center gap-3 mb-6">
            <div className="rounded-xl bg-brand-primary p-3 text-white">
              <ShieldCheck size={30} />
            </div>

            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                RouteShield
              </h1>

              <p className="text-sm text-slate-500">
                Weather-Aware Truck Routing
              </p>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-6">
            <div className="flex items-center gap-2 mb-4">
              <Server size={20} />

              <h2 className="font-semibold">
                System Status
              </h2>
            </div>

            {isPending && (
              <div className="flex items-center gap-2 rounded-lg bg-slate-50 p-4">
                <Loader2
                  size={20}
                  className="animate-spin"
                />
                Connecting to Django API...
              </div>
            )}

            {isConnected && (
              <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-4">
                <div className="flex items-center gap-2 text-emerald-700 font-semibold">
                  <CheckCircle2 size={20} />
                  Backend connected
                </div>

                <p className="mt-2 text-sm text-emerald-700">
                  {data.message}
                </p>

                <div className="mt-4 space-y-2 text-sm text-slate-600">
                  <p>Service: {data.service}</p>
                  <p>Version: {data.version}</p>
                  <p>
                    Checked at:{" "}
                    {new Date(data.timestamp).toLocaleString()}
                  </p>
                </div>
              </div>
            )}

            {isError && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-4">
                <div className="flex items-center gap-2 font-semibold text-red-700">
                  <AlertCircle size={20} />
                  Backend unavailable
                </div>

                <p className="mt-2 text-sm text-red-600">
                  Make sure Django is running on port 8000.
                </p>
              </div>
            )}

            <button
              onClick={() => refetch()}
              disabled={isFetching}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-brand-accent px-4 py-3 font-medium text-white hover:bg-teal-700 disabled:opacity-50"
            >
              <RefreshCw
                size={17}
                className={isFetching ? "animate-spin" : ""}
              />

              Check Connection
            </button>
          </div>

          <p className="mt-6 text-center text-xs text-slate-400">
            React + TypeScript + Django REST Framework
          </p>
        </div>
      </div>
    </main>
  );
}

export default App;