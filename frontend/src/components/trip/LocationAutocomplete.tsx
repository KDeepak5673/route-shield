import { apiFailure } from "../../utils/apiFailure";
import { useId, useRef, useState, useEffect, type KeyboardEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { CircleCheck, CircleDot, LoaderCircle, MapPin, X } from "lucide-react";
import { useDebounce } from "../../hooks/useDebounce";
import { searchLocations } from "../../services/location.service";
import type { LocationField } from "../../hooks/useTripPlanner";
import type { Location } from "../../types/route.types";

interface Props {
  label: string;
  placeholder: string;
  value: LocationField;
  onChange: (value: LocationField) => void;
  error?: string;
}

function suggestionLines(place: Location) {
  if (place.title && place.title !== place.name)
    return [place.title, place.name];
  const [primary, ...region] = place.name.split(", ");
  const details = [place.city, place.state, place.country].filter(
    (part) => part && part !== primary,
  );
  return [primary, (region.length ? region : details).join(", ")];
}

export default function LocationAutocomplete({
  label,
  placeholder,
  value,
  onChange,
  error,
}: Props) {
  const id = useId();
  const listId = id + "-list";
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<Location | null>(null);
  const selected = typeof value !== "string";
  const text = selected ? value.name : value;
  const query = selected ? "" : text.trim();
  const debounced = useDebounce(query, 300);
  const searchable = query.length >= 3 && query.length <= 200;
  // Detach the old query immediately so its AbortSignal fires during debounce.
  const key = searchable && query === debounced ? query : "";
  const search = useQuery({
    queryKey: ["locations", key],
    queryFn: ({ signal }) => searchLocations(key, signal),
    enabled: open && !!key,
    staleTime: 5 * 60 * 1000,
    retry: false,
    networkMode: "always",
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const loading = open && searchable && (!key || search.isFetching);
  const failed = open && !!key && search.isError;
  const locations = key && !failed && !loading ? (search.data ?? []) : [];
  const expanded = open && locations.length > 0;
  const index = active && expanded ? locations.indexOf(active) : -1;
  const Marker = label === "Origin" ? CircleDot : MapPin;

  function dismiss() {
    setOpen(false);
    setActive(null);
  }
  function choose(location: Location) {
    onChange(location);
    dismiss();
    input.current?.focus();
  }

  function handleKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Escape" && open && query) {
      event.preventDefault();
      event.stopPropagation();
      dismiss();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!searchable) return;
      event.preventDefault();
      setOpen(true);
      if (!locations.length) return;
      const down = event.key === "ArrowDown";
      const next =
        index < 0
          ? down
            ? 0
            : locations.length - 1
          : (index + (down ? 1 : -1) + locations.length) % locations.length;
      setActive(locations[next]);
    } else if (event.key === "Enter" && open && query) {
      event.preventDefault();
      if (index >= 0) choose(locations[index]);
    }
  }

  useEffect(() => {
    if (!expanded) return;
    const viewport = window.visualViewport;
    function reveal() {
      const popup = list.current;
      if (!popup) return;
      const available = viewport?.height ?? window.innerHeight;
      popup.style.maxHeight =
        Math.max(64, Math.min(240, available * 0.37)) + "px";
      popup.scrollIntoView?.({ block: "nearest" });
      // A virtual keyboard can shrink just the visual viewport, leaving
      // scrollIntoView satisfied while the last options are behind the keyboard.
      const scroller = popup.closest(".planning-scroll");
      if (viewport && scroller) {
        const overlap =
          popup.getBoundingClientRect().bottom -
          (viewport.offsetTop + viewport.height);
        if (overlap > 0) scroller.scrollTop += Math.ceil(overlap);
      }
    }
    reveal();
    viewport?.addEventListener("resize", reveal);
    return () => viewport?.removeEventListener("resize", reveal);
  }, [expanded, key]);

  useEffect(() => {
    if (index >= 0)
      list.current?.children[index]?.scrollIntoView?.({ block: "nearest" });
  }, [index]);

  let message = "";
  if (open && query) {
    if (!searchable)
      message =
        query.length < 3
          ? "Type at least 3 characters."
          : "Use 200 characters or fewer.";
    else if (loading) message = "Searching locations...";
    else if (failed)
      message = "Location search failed. " + apiFailure(search.error).message;
    else if (!locations.length)
      message = "No matching locations. Try a city or street address.";
    else
      message =
        locations.length +
        (locations.length === 1 ? " suggestion" : " suggestions") +
        " available. Use the arrow keys and Enter to select.";
  }

  return (
    <div className="relative">
      <label htmlFor={id} className="trip-label mb-1.5 w-fit bg-surface">
        {label}
      </label>
      <div className="trip-control">
        <Marker
          size={17}
          aria-hidden
          className={
            "ml-3 shrink-0 " +
            (label === "Origin" ? "text-brand-hover" : "text-brand-primary")
          }
        />
        <input
          ref={input}
          id={id}
          role="combobox"
          type="text"
          placeholder={placeholder}
          autoComplete="off"
          required
          maxLength={200}
          value={text}
          aria-expanded={expanded}
          aria-autocomplete="list"
          aria-controls={listId}
          aria-busy={loading}
          aria-activedescendant={index >= 0 ? listId + "-" + index : undefined}
          aria-invalid={!!error}
          aria-describedby={
            error ? id + "-error" : selected ? id + "-selected" : undefined
          }
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onBlur={dismiss}
          onKeyDown={handleKey}
          onChange={(event) => {
            onChange(event.target.value);
            setActive(null);
            setOpen(true);
          }}
        />
        {loading && (
          <LoaderCircle
            aria-hidden
            size={16}
            className="shrink-0 animate-spin text-brand-hover"
          />
        )}
        {selected && (
          <span id={id + "-selected"} className="text-brand-hover">
            <CircleCheck size={17} aria-hidden />
            <span className="sr-only">Location selected</span>
          </span>
        )}
        {text && (
          <button
            type="button"
            aria-label={"Clear " + label}
            className="grid size-11 shrink-0 place-items-center text-muted hover:text-ink"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              onChange("");
              dismiss();
              input.current?.focus();
            }}
          >
            <X size={16} aria-hidden />
          </button>
        )}
      </div>
      <ul
        ref={list}
        hidden={!expanded}
        role="listbox"
        aria-label={label + " suggestions"}
        id={listId}
        onMouseDown={(event) => event.preventDefault()}
        className="absolute inset-x-0 top-full z-30 mt-1 max-h-56 overflow-y-auto overscroll-contain rounded-lg border border-border bg-surface p-1 shadow-lg"
      >
        {expanded &&
          locations.map((place, i) => {
            const [primary, secondary] = suggestionLines(place);
            return (
              <li
                key={place.id ?? i}
                id={listId + "-" + i}
                role="option"
                aria-selected={index === i}
                className="flex min-h-12 cursor-pointer items-start gap-2 rounded-md border-l-2 border-transparent p-2 hover:bg-slate-100 aria-selected:border-brand-hover aria-selected:bg-teal-50"
                onClick={() => choose(place)}
              >
                <MapPin
                  size={16}
                  aria-hidden
                  className="mt-0.5 shrink-0 text-brand-hover"
                />
                <div className="min-w-0">
                  <p className="font-medium text-ink">{primary}</p>
                  {secondary && (
                    <p className="mt-0.5 text-xs text-secondary">{secondary}</p>
                  )}
                </div>
              </li>
            );
          })}
      </ul>
      <p
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className={
          expanded || loading || !message
            ? "sr-only"
            : failed
              ? "trip-error mt-1"
              : "mt-1 bg-surface text-xs text-secondary"
        }
      >
        {message}
      </p>
      {error && (
        <p id={id + "-error"} className="trip-error mt-1 bg-surface">
          {error}
        </p>
      )}
    </div>
  );
}
