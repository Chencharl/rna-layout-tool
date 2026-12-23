import { useMemo, useState } from "react";

import { MODIFICATION_DICTIONARY, findDictionaryEntry } from "@/lib/modificationDictionary";
import type { RnaLabel, RnaNucleotide } from "@/lib/types";

type MarkKind = "adduct" | "note";

type RNAInspectorProps = {
  nucleotide?: RnaNucleotide;
  labelsAtPosition: RnaLabel[];
  selectedLabelId: string | null;
  totalPositions: number;
  /** Stems can be straightened on the tRNA cloverleaf only. */
  canAlignStem: boolean;
  onSelectPos: (pos: number) => void;
  onSelectLabel: (id: string | null) => void;
  onBaseChange: (value: string) => void;
  onPositionLabelChange: (value: string) => void;
  onCoordinateChange: (key: "x" | "y", value: number) => void;
  onCreateMark: (kind: MarkKind, text: string, color?: string) => void;
  onUpdateLabel: (id: string, key: "text" | "color" | "dx" | "dy", value: string | number) => void;
  onRemoveLabel: (id: string) => void;
  onAlignSelectedStem: () => void;
  onInsertAfter: () => void;
  onDeletePoint: () => void;
  onOpenDictionary: () => void;
};

const MARK_KINDS: Array<{ kind: MarkKind; label: string; placeholder: string; color: string }> = [
  { kind: "adduct", label: "Adduct", placeholder: "Adduct label", color: "#9a3412" },
  { kind: "note", label: "Note", placeholder: "Free-text note", color: "#475569" },
];

/**
 * A position typed as a number. It is applied on Enter or when the field is left,
 * so a large figure is not redrawn for every digit.
 */
function PositionField({
  label,
  value,
  totalPositions,
  onSelectPos,
}: {
  label: string;
  value?: number;
  totalPositions: number;
  onSelectPos: (pos: number) => void;
}) {
  const [draft, setDraft] = useState(value === undefined ? "" : String(value));

  function commit() {
    const pos = Math.round(Number(draft));

    if (draft.trim() && Number.isFinite(pos) && pos >= 1 && pos <= totalPositions) {
      if (pos !== value) {
        onSelectPos(pos);
      }
      return;
    }
    setDraft(value === undefined ? "" : String(value));
  }

  return (
    <label className="field">
      <span>{label}</span>
      <input
        type="number"
        inputMode="numeric"
        min={1}
        max={totalPositions}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            commit();
          }
        }}
      />
    </label>
  );
}

export function RNAInspector({
  nucleotide,
  labelsAtPosition,
  selectedLabelId,
  totalPositions,
  canAlignStem,
  onSelectPos,
  onSelectLabel,
  onBaseChange,
  onPositionLabelChange,
  onCoordinateChange,
  onCreateMark,
  onUpdateLabel,
  onRemoveLabel,
  onAlignSelectedStem,
  onInsertAfter,
  onDeletePoint,
  onOpenDictionary,
}: RNAInspectorProps) {
  const [markKind, setMarkKind] = useState<MarkKind>("adduct");
  const [markDraft, setMarkDraft] = useState("");

  const activeLabel = useMemo(
    () => labelsAtPosition.find((label) => label.id === selectedLabelId) ?? labelsAtPosition[0],
    [labelsAtPosition, selectedLabelId],
  );
  const activeKind = MARK_KINDS.find((item) => item.kind === markKind) ?? MARK_KINDS[0];
  const token = nucleotide?.originalToken ?? nucleotide?.modification ?? nucleotide?.base ?? "";
  const dictionaryEntry = findDictionaryEntry(token);

  function submitMark() {
    const text = markDraft.trim();
    if (!text) {
      return;
    }
    onCreateMark(markKind, text, activeKind.color);
    setMarkDraft("");
  }

  if (!nucleotide) {
    return (
      <div className="inspector">
        <section className="group">
          <div className="empty-panel">
            <p className="empty-title">No position selected</p>
            <p className="empty-state">
              Click a base on the canvas to edit its residue, label, and coordinates.
            </p>
            {totalPositions > 0 ? (
              <PositionField
                label={`Or go to a position (1–${totalPositions})`}
                totalPositions={totalPositions}
                onSelectPos={onSelectPos}
              />
            ) : null}
            <button type="button" className="button" onClick={onInsertAfter}>
              Add a base at the 3′ end
            </button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="inspector">
      <section className="group">
        <div className="group-heading">
          <h2>
            Position{" "}
            {nucleotide.chain
              ? `${nucleotide.chainPosition ?? nucleotide.pos} of ${nucleotide.chain}`
              : nucleotide.positionLabel ?? nucleotide.sprinzlLabel ?? nucleotide.pos}
          </h2>
          <span className="residue-badge">{nucleotide.modification ?? nucleotide.base}</span>
        </div>

        <div className="field-grid">
          <PositionField
            key={nucleotide.pos}
            label="Go to position"
            value={nucleotide.pos}
            totalPositions={totalPositions}
            onSelectPos={onSelectPos}
          />

          <label className="field">
            <span>Shown label</span>
            <input
              value={nucleotide.positionLabel ?? ""}
              placeholder={nucleotide.sprinzlLabel ?? "e.g. 17A"}
              onChange={(event) => onPositionLabelChange(event.target.value)}
            />
            {nucleotide.sprinzlLabel ? (
              <small>Reference slot: {nucleotide.sprinzlLabel}</small>
            ) : null}
          </label>

          <label className="field full-span">
            <span>Residue</span>
            <input
              className="mono"
              value={token}
              list="dictionary-tokens"
              onChange={(event) => onBaseChange(event.target.value)}
            />
            <small>
              {dictionaryEntry ? (
                <>
                  <strong>{dictionaryEntry.symbol}</strong>
                  {dictionaryEntry.name ? ` · ${dictionaryEntry.name}` : ""}
                </>
              ) : (
                "Plain base. "
              )}{" "}
              <button type="button" className="text-link" onClick={onOpenDictionary}>
                Open dictionary
              </button>
            </small>
          </label>

          <label className="field">
            <span>X</span>
            <input
              type="number"
              value={nucleotide.x}
              onChange={(event) => onCoordinateChange("x", Number(event.target.value))}
            />
          </label>

          <label className="field">
            <span>Y</span>
            <input
              type="number"
              value={nucleotide.y}
              onChange={(event) => onCoordinateChange("y", Number(event.target.value))}
            />
          </label>
        </div>

        <datalist id="dictionary-tokens">
          {MODIFICATION_DICTIONARY.map((entry) => (
            <option key={entry.symbol} value={entry.code ?? entry.symbol}>
              {entry.symbol}
              {entry.name ? ` · ${entry.name}` : ""}
            </option>
          ))}
        </datalist>
      </section>

      <section className="group">
        <div className="group-heading">
          <h2>Marks</h2>
          <span className="count">{labelsAtPosition.length}</span>
        </div>

        <div className="segmented compact" role="group" aria-label="Kind of mark to add">
          {MARK_KINDS.map((item) => (
            <button
              key={item.kind}
              type="button"
              className={markKind === item.kind ? "active" : ""}
              aria-pressed={markKind === item.kind}
              onClick={() => setMarkKind(item.kind)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <form
          className="inline-form"
          onSubmit={(event) => {
            event.preventDefault();
            submitMark();
          }}
        >
          <input
            value={markDraft}
            placeholder={activeKind.placeholder}
            aria-label={`${activeKind.label} to add`}
            onChange={(event) => setMarkDraft(event.target.value)}
          />
          <button type="submit" className="button" disabled={!markDraft.trim()}>
            Add
          </button>
        </form>
        <p className="hint">
          Adds a label next to this position; drag it in Move labels mode.
        </p>

        {labelsAtPosition.length > 0 ? (
          <div className="mark-pill-row">
            {labelsAtPosition.map((label) => (
              <button
                key={label.id}
                type="button"
                className={label.id === activeLabel?.id ? "mark-pill active" : "mark-pill"}
                onClick={() => onSelectLabel(label.id)}
              >
                <small>{label.kind}</small>
                {label.text}
              </button>
            ))}
          </div>
        ) : null}

        {activeLabel ? (
          <div className="field-grid">
            <label className="field full-span">
              <span>Mark text</span>
              <input
                value={activeLabel.text}
                onChange={(event) => onUpdateLabel(activeLabel.id, "text", event.target.value)}
              />
            </label>

            <label className="field full-span">
              <span>Color</span>
              <input
                className="mono"
                value={activeLabel.color}
                onChange={(event) => onUpdateLabel(activeLabel.id, "color", event.target.value)}
              />
            </label>

            <label className="field">
              <span>Offset X</span>
              <input
                type="number"
                value={activeLabel.dx}
                onChange={(event) => onUpdateLabel(activeLabel.id, "dx", Number(event.target.value))}
              />
            </label>

            <label className="field">
              <span>Offset Y</span>
              <input
                type="number"
                value={activeLabel.dy}
                onChange={(event) => onUpdateLabel(activeLabel.id, "dy", Number(event.target.value))}
              />
            </label>

            <button
              type="button"
              className="button full-span"
              onClick={() => onRemoveLabel(activeLabel.id)}
            >
              Remove this mark
            </button>
          </div>
        ) : null}
      </section>

      <section className="group">
        <div className="group-heading">
          <h2>Edit points</h2>
        </div>
        <div className="button-stack">
          {canAlignStem ? (
            <button type="button" className="button" onClick={onAlignSelectedStem}>
              Straighten this stem
            </button>
          ) : null}
          <button type="button" className="button" onClick={onInsertAfter}>
            Insert a base after this one
          </button>
          <button type="button" className="button danger" onClick={onDeletePoint}>
            Delete this base
          </button>
        </div>
      </section>
    </div>
  );
}
