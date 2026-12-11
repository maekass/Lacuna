import type { WatchlistFilters } from "@/lib/watchlist/watchlistQuery";
import {
  REGULATORY_PATH_FILTERS,
  WATCHLIST_FILTER_INDICATIONS,
} from "@/lib/watchlist/watchlistQuery";
import { WATCHLIST_STAGES } from "@/types/watchlist";

interface FilterGroupProps {
  label: string;
  value: string | null;
  options: readonly string[];
  onChange: (value: string | null) => void;
}

function pillClass(active: boolean): string {
  return active
    ? "rounded-lg bg-lacuna-plum px-3 py-2 text-sm font-medium whitespace-nowrap text-primary-foreground"
    : "rounded-lg bg-muted px-3 py-2 text-sm font-medium whitespace-nowrap text-foreground hover:bg-secondary";
}

function FilterGroup({ label, value, options, onChange }: FilterGroupProps) {
  return (
    <div>
      <p className="lacuna-kicker text-[10px] text-lacuna-plum/80">{label}</p>
      <div
        className="mt-2 flex flex-wrap gap-2"
        role="group"
        aria-label={label}
      >
        <button
          type="button"
          className={pillClass(value == null)}
          aria-pressed={value == null}
          onClick={() => onChange(null)}
        >
          All
        </button>
        {options.map((option) => (
          <button
            key={option}
            type="button"
            className={pillClass(value === option)}
            aria-pressed={value === option}
            onClick={() => onChange(option)}
          >
            {option}
          </button>
        ))}
      </div>
    </div>
  );
}

interface WatchlistFiltersProps {
  filters: WatchlistFilters;
  /** Preformatted visible-note count, for example "2 of 4 notes". */
  noteCountLabel: string;
  onChange: (
    key: "indication" | "stage" | "regulatory",
    value: string | null,
  ) => void;
}

/** Three pill groups and the count of notes those groups leave visible. */
export default function WatchlistFilters({
  filters,
  noteCountLabel,
  onChange,
}: WatchlistFiltersProps) {
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {noteCountLabel}
      </p>
      <FilterGroup
        label="Indication"
        value={filters.indication}
        options={WATCHLIST_FILTER_INDICATIONS}
        onChange={(value) => onChange("indication", value)}
      />
      <FilterGroup
        label="Stage"
        value={filters.stage}
        options={WATCHLIST_STAGES}
        onChange={(value) => onChange("stage", value)}
      />
      <FilterGroup
        label="Regulatory Path"
        value={filters.regulatory}
        options={REGULATORY_PATH_FILTERS}
        onChange={(value) => onChange("regulatory", value)}
      />
    </div>
  );
}
