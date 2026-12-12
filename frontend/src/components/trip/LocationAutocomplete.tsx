import { useId, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { MapPin, Loader2, X } from "lucide-react";

import { useDebounce } from "../../hooks/useDebounce";
import { searchLocations } from "../../services/location.service";
import type { Location } from "../../types/route.types";

interface Props {
  label: string;
  placeholder: string;
  value: Location | null;
  onChange: (location: Location | null) => void;
}

export default function LocationAutocomplete({
  label,
  placeholder,
  value,
  onChange,
}: Props) {

  const inputId = useId();

  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);

  const debouncedQuery = useDebounce(
    query.trim(),
    400,
  );

  const searchEnabled =
    isOpen &&
    !value &&
    debouncedQuery.length >= 3;

  const { data, isFetching, isError } = useQuery({
    queryKey: ["locations", debouncedQuery],
    queryFn: ({ signal }) =>
      searchLocations(debouncedQuery, signal),
    enabled: searchEnabled,
    staleTime: 5 * 60 * 1000,
  });

  const showResults =
    searchEnabled &&
    query.trim() === debouncedQuery;

  const locations = data ?? [];

  return (
    <div className="relative space-y-2">

      <label
        htmlFor={inputId}
        className="text-sm font-medium text-slate-700"
      >
        {label}
      </label>

      <div className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3">

        <MapPin size={18} className="text-slate-400" />

        <input
          id={inputId}
          type="text"
          value={value?.name ?? query}
          placeholder={placeholder}
          autoComplete="off"
          className="w-full py-3 text-sm outline-none"
          onFocus={() => setIsOpen(true)}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              setIsOpen(false);
            }
          }}
          onChange={(event) => {
            onChange(null);
            setQuery(event.target.value);
            setIsOpen(true);
          }}
        />

        {(value || query) && (
          <button
            type="button"
            aria-label={`Clear ${label}`}
            onClick={() => {
              onChange(null);
              setQuery("");
              setIsOpen(false);
            }}
          >
            <X size={16} />
          </button>
        )}

      </div>

      {showResults && (
        <div className="absolute z-30 w-full rounded-lg border border-slate-200 bg-white shadow-lg">

          {isFetching ? (
            <div className="flex items-center gap-2 p-3 text-sm">
              <Loader2
                size={16}
                className="animate-spin"
              />
              Searching locations...
            </div>
          ) : isError ? (
            <p className="p-3 text-sm text-red-600">
              Location search is unavailable.
            </p>
          ) : locations.length === 0 ? (
            <p className="p-3 text-sm text-slate-500">
              No locations found.
            </p>
          ) : (
            locations.map((location, index) => (
              <button
                type="button"
                key={location.id ?? index}
                className="flex w-full gap-3 p-3 text-left hover:bg-slate-100 focus:bg-slate-100"
                onClick={() => {
                  onChange(location);
                  setQuery("");
                  setIsOpen(false);
                }}
              >
                <MapPin
                  size={17}
                  className="mt-1 shrink-0 text-slate-400"
                />

                <div>
                  <p className="text-sm font-medium">
                    {location.title ?? location.name}
                  </p>

                  <p className="text-xs text-slate-500">
                    {location.name}
                  </p>
                </div>
              </button>
            ))
          )}

        </div>
      )}

    </div>
  );
}