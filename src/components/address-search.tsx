import { useEffect, useRef, useState } from "react";
import { Loader2, MapPin, PencilLine, Search } from "lucide-react";
import { MIN_QUERY, searchAddresses, type AddressSuggestion } from "@/lib/address-search";
import type { DeliveryDetails } from "@/lib/delivery";

export function AddressSearch({ country, onPick, onManual }: { country: string; onPick: (fields: Partial<DeliveryDetails>) => void; onManual: () => void }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<AddressSuggestion[]>([]);
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => { setQuery(""); setResults([]); setStatus("idle"); }, [country]);
  useEffect(() => {
    if (!country || query.trim().length < MIN_QUERY) { setResults([]); setStatus("idle"); return; }
    const ctrl = new AbortController();
    setStatus("loading");
    const t = setTimeout(() => {
      searchAddresses(query, country, ctrl.signal)
        .then((r) => { setResults(r); setActive(-1); setStatus("done"); })
        .catch((e) => { if (!ctrl.signal.aborted) { console.error(e); setResults([]); setStatus("error"); } });
    }, 350);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [query, country]);
  useEffect(() => {
    const close = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);

  const pick = (s: AddressSuggestion) => { onPick(s.fields); setQuery(""); setResults([]); setStatus("idle"); setOpen(false); };
  const showList = open && status !== "idle";

  return (
    <div ref={box} className="space-y-1.5">
      <label htmlFor="address-search" className="text-sm font-medium">Address search</label>
      <div className="relative">
      <div className="flex h-11 items-center gap-2 rounded-md border border-input bg-card px-3 focus-within:ring-1 focus-within:ring-ring">
        <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
        <input id="address-search" type="search" role="combobox" aria-expanded={showList} aria-controls="address-suggestions" aria-autocomplete="list" autoComplete="off" disabled={!country}
          value={query} maxLength={200}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)); }
            else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
            else if (e.key === "Enter" && showList && results[active]) { e.preventDefault(); pick(results[active]); }
            else if (e.key === "Escape") setOpen(false);
          }}
          placeholder={country ? "Search or paste your full address…" : "Choose a country first"}
          className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed" />
        {status === "loading" && <Loader2 aria-label="Searching" className="h-4 w-4 shrink-0 animate-spin text-muted-foreground" />}
      </div>
      {showList && (
        <div id="address-suggestions" role="listbox" className="absolute inset-x-0 top-full z-30 mt-1 overflow-hidden rounded-md border bg-popover text-popover-foreground shadow-lg">
          {status === "loading" && results.length === 0 && <p className="px-3 py-3 text-sm text-muted-foreground">Searching addresses…</p>}
          {results.map((s, i) => (
            <button key={s.id} type="button" role="option" aria-selected={i === active} onClick={() => pick(s)}
              className={`flex w-full items-start gap-2 px-3 py-2.5 text-left text-sm hover:bg-accent ${i === active ? "bg-accent" : ""}`}>
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
              <span className="min-w-0"><span className="block truncate font-medium">{s.label}</span>{s.detail && <span className="block truncate text-xs text-muted-foreground">{s.detail}</span>}</span>
            </button>
          ))}
          {status === "done" && results.length === 0 && <p className="px-3 py-3 text-sm text-muted-foreground">We couldn’t find that address. Try a street name or postal code, or enter it below.</p>}
          {status === "error" && <p className="px-3 py-3 text-sm text-muted-foreground">Address search isn’t available right now. Please enter the address below.</p>}
          <button type="button" onClick={() => { setOpen(false); onManual(); }} className="flex w-full items-center gap-2 border-t px-3 py-2.5 text-left text-sm font-medium hover:bg-accent">
            <PencilLine className="h-4 w-4 shrink-0" /> Enter address manually
          </button>
        </div>
      )}
      </div>
      <p className="text-xs text-muted-foreground">Pick a suggestion to fill the fields below, then check them. You can also type the address yourself.</p>
    </div>
  );
}
