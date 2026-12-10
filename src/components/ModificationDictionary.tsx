import { useEffect, useMemo, useState } from "react";

import {
  DICTIONARY_SOURCE_URL,
  MODIFICATION_DICTIONARY,
  getSequenceTokenForEntry,
  searchDictionary,
  summarizeDictionaryUsage,
  type DictionaryBase,
  type DictionaryEntry,
} from "@/lib/modificationDictionary";
import type { RnaNucleotide } from "@/lib/types";

type ModificationDictionaryProps = {
  nucleotides: RnaNucleotide[];
  selectedNucleotide?: RnaNucleotide;
  onSelectPos: (pos: number) => void;
  onApply: (token: string, entry: DictionaryEntry) => void;
};

const BASE_FILTERS: Array<DictionaryBase | "all"> = ["all", "A", "C", "G", "U"];

function isDictionaryBase(value: string | undefined): value is DictionaryBase {
  return value === "A" || value === "C" || value === "G" || value === "U";
}

export function ModificationDictionary({
  nucleotides,
  selectedNucleotide,
  onSelectPos,
  onApply,
}: ModificationDictionaryProps) {
  const [query, setQuery] = useState("");
  const [baseFilter, setBaseFilter] = useState<DictionaryBase | "all">("all");
  const selectedBase = selectedNucleotide?.base?.toUpperCase();
  const selectedPos = selectedNucleotide?.pos;

  // Selecting a base narrows the list to residues that can sit on that base.
  useEffect(() => {
    if (isDictionaryBase(selectedBase)) {
      setBaseFilter(selectedBase);
    }
  }, [selectedBase, selectedPos]);

  const usage = useMemo(() => summarizeDictionaryUsage(nucleotides), [nucleotides]);
  const entries = useMemo(() => searchDictionary(query, baseFilter), [query, baseFilter]);
  const selectedLabel = selectedNucleotide
    ? selectedNucleotide.positionLabel ??
      selectedNucleotide.sprinzlLabel ??
      selectedNucleotide.sequenceIndex?.toString() ??
      selectedNucleotide.pos.toString()
    : null;

  return (
    <div className="dictionary">
      <section className="group">
        <div className="group-heading">
          <h2>In this figure</h2>
          <span className="count">{usage.length}</span>
        </div>
        {usage.length > 0 ? (
          <ul className="usage-list">
            {usage.map(({ entry, positions }) => (
              <li key={entry.symbol} className="usage-row">
                <div className="usage-symbol">
                  <code className="code-chip">{entry.code ?? "–"}</code>
                  <span>
                    <strong>{entry.symbol}</strong>
                    {entry.name ? <small>{entry.name}</small> : null}
                  </span>
                </div>
                <div className="position-chips">
                  {positions.map((position) => (
                    <button
                      key={position.pos}
                      type="button"
                      className={
                        position.pos === selectedPos ? "position-chip active" : "position-chip"
                      }
                      onClick={() => onSelectPos(position.pos)}
                      title={`Select position ${position.label} on the canvas`}
                    >
                      {position.label}
                    </button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty-state">
            No modified residue in the sequence yet. Type a dictionary code into the sequence, or
            select a base and pick a residue below.
          </p>
        )}
      </section>

      <section className="group dictionary-browser">
        <div className="group-heading">
          <h2>Dictionary</h2>
          <a href={DICTIONARY_SOURCE_URL} target="_blank" rel="noreferrer" className="text-link">
            Source table
          </a>
        </div>

        <input
          type="search"
          value={query}
          placeholder="Search code, symbol, or name"
          aria-label="Search the modification dictionary"
          onChange={(event) => setQuery(event.target.value)}
        />

        <div className="segmented compact" role="group" aria-label="Filter by parent base">
          {BASE_FILTERS.map((base) => (
            <button
              key={base}
              type="button"
              className={baseFilter === base ? "active" : ""}
              aria-pressed={baseFilter === base}
              onClick={() => setBaseFilter(base)}
            >
              {base === "all" ? "All" : base}
            </button>
          ))}
        </div>

        <p className="hint">
          {selectedNucleotide
            ? `Click a residue to place it at position ${selectedLabel}.`
            : "Select a base on the canvas, then click a residue to place it there."}
        </p>

        <ul className="dictionary-list">
          {entries.map((entry) => {
            const isCurrent = selectedNucleotide?.modification === entry.symbol;

            return (
              <li key={entry.symbol}>
                <button
                  type="button"
                  className={isCurrent ? "dictionary-row active" : "dictionary-row"}
                  disabled={!selectedNucleotide}
                  onClick={() => onApply(getSequenceTokenForEntry(entry), entry)}
                  title={
                    selectedNucleotide
                      ? `Set position ${selectedLabel} to ${entry.symbol}`
                      : "Select a base on the canvas first"
                  }
                >
                  <code className="code-chip">{entry.code ?? "–"}</code>
                  <span className="dictionary-text">
                    <strong>{entry.symbol}</strong>
                    {entry.name ? <small>{entry.name}</small> : null}
                  </span>
                  <span className="base-tag">{entry.base}</span>
                </button>
              </li>
            );
          })}
        </ul>

        {entries.length === 0 ? (
          <p className="empty-state">No residue matches this search.</p>
        ) : null}

        <p className="hint">
          {entries.length} of {MODIFICATION_DICTIONARY.length} residues. The code column is what
          you type in the sequence; “–” means the table has no one-letter code, so the symbol is
          used instead.
        </p>
      </section>
    </div>
  );
}
