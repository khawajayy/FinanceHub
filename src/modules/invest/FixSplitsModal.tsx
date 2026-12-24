import { Plus, Split, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import LE, { type SplitCandidate, type Txn } from "@/engine/ledger-engine.js";
import { AmountInput, Modal } from "@/components/ui";
import { cx, fmtNum, stripNum } from "@/lib/format";
import { useInvest } from "@/stores/invest";
import { toast } from "@/stores/ui";

const EPS = LE.EPS;
const DAY = 86400000;

interface DateSplitRow {
  key: string;
  assetId: string;
  date: string; // yyyy-mm-dd
  ratio: string;
}

const fmtDateShort = (d: string) =>
  new Date(d).toLocaleDateString([], { year: "numeric", month: "short", day: "2-digit" });

function fmtRatioLabel(r: number) {
  if (!Number.isFinite(r) || r <= 0) return "";
  if (r >= 1) return `${Number.isInteger(r) ? r : +r.toFixed(4)}:1 forward`;
  const inv = 1 / r;
  const clean = Math.abs(inv - Math.round(inv)) < 1e-4 ? Math.round(inv) : +inv.toFixed(4);
  return `1:${clean} reverse`;
}

function makeRow(assetId: string): DateSplitRow {
  return { key: LE.makeId(), assetId, date: new Date().toISOString().slice(0, 10), ratio: "" };
}

export function FixSplitsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const transactions = useInvest((s) => s.transactions);
  const assets = useInvest((s) => s.assets);
  const mutate = useInvest((s) => s.mutate);

  const assetList = useMemo(() => Object.values(assets).sort((a, b) => a.symbol.localeCompare(b.symbol)), [assets]);
  const candidates = useMemo(() => LE.detectSplitAdjustments(transactions), [transactions]);

  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [rows, setRows] = useState<DateSplitRow[]>([]);

  useEffect(() => {
    if (!open) return;
    const init: Record<string, boolean> = {};
    for (const c of candidates) init[c.txnId] = true;
    setSelected(init);
    setRows(candidates.length === 0 && assetList[0] ? [makeRow(assetList[0].id)] : []);
  }, [open]);

  const sym = (id: string) => (assets[id]?.symbol || id).toUpperCase();

  const previewRow = (r: DateSplitRow) => {
    const ratio = stripNum(r.ratio);
    if (!r.assetId || !r.date || !(ratio > 0) || Math.abs(ratio - 1) < EPS) {
      return { valid: false, reason: null as string | null, preQty: 0, postQty: 0, ratio: 0 };
    }
    const splitMs = new Date(`${r.date}T12:00:00`).getTime();
    if (!Number.isFinite(splitMs)) return { valid: false, reason: "Invalid date", preQty: 0, postQty: 0, ratio };
    const dup = transactions.some(
      (t) => t.type === "SPLIT" && t.assetId === r.assetId && Math.abs(new Date(t.date).getTime() - splitMs) < DAY
    );
    if (dup) return { valid: false, reason: "Split already exists on this date", preQty: 0, postQty: 0, ratio };
    const txnsBefore = transactions.filter((t) => new Date(t.date).getTime() <= splitMs);
    const book = LE.replay(txnsBefore) as { pos: Record<string, { qty: number }> };
    const preQty = book.pos[r.assetId]?.qty || 0;
    if (preQty <= EPS) return { valid: false, reason: "Held 0 on this date", preQty: 0, postQty: 0, ratio };
    return { valid: true, reason: null, preQty, postQty: preQty * ratio, ratio };
  };

  const selectedCandidates: SplitCandidate[] = candidates.filter((c) => selected[c.txnId]);
  const validRows = rows.map((r) => ({ row: r, preview: previewRow(r) })).filter((x) => x.preview.valid);
  const totalChanges = selectedCandidates.length + validRows.length;

  const toggleAll = (on: boolean) => {
    const next: Record<string, boolean> = {};
    for (const c of candidates) next[c.txnId] = on;
    setSelected(next);
  };

  const updateRow = (key: string, patch: Partial<DateSplitRow>) =>
    setRows((cur) => cur.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const removeRow = (key: string) => setRows((cur) => cur.filter((r) => r.key !== key));

  const apply = () => {
    if (!totalChanges) {
      toast("No split changes selected", true);
      return;
    }
    const convertMap = new Map(selectedCandidates.map((c) => [c.txnId, c]));
    mutate((d) => {
      for (let i = 0; i < d.transactions.length; i++) {
        const t = d.transactions[i];
        const c = convertMap.get(t.id);
        if (!c) continue;
        d.transactions[i] = {
          id: t.id,
          _seq: t._seq,
          type: "SPLIT",
          assetId: c.assetId,
          ratio: +c.ratio.toFixed(8),
          date: t.date,
          note: t.note || `${fmtRatioLabel(c.ratio)} split`,
        };
      }
      let nextSeq = d.transactions.reduce((m, t) => Math.max(m, t._seq || 0), -1) + 1;
      for (const { row, preview } of validRows) {
        const iso = new Date(`${row.date}T12:00:00`).toISOString();
        const txn: Txn = {
          id: LE.makeId(),
          _seq: nextSeq++,
          type: "SPLIT",
          assetId: row.assetId,
          ratio: +preview.ratio.toFixed(8),
          date: iso,
          note: `${fmtRatioLabel(preview.ratio)} split`,
        };
        d.transactions.push(txn);
      }
    });
    const parts: string[] = [];
    if (selectedCandidates.length) parts.push(`converted ${selectedCandidates.length}`);
    if (validRows.length) parts.push(`added ${validRows.length}`);
    toast(`Splits updated (${parts.join(", ")})`);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title="Fix splits in batch"
      icon={<Split size={16} />}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={!totalChanges} onClick={apply}>
            Apply {totalChanges ? `${totalChanges} change${totalChanges === 1 ? "" : "s"}` : ""}
          </button>
        </>
      }
    >
      <p className="text-xs leading-relaxed text-muted">
        Convert existing holding adjustments into <b className="text-ink">SPLIT</b> entries, or insert splits by date. Cost basis stays unchanged and chart spikes are removed automatically.
      </p>

      {/* Section 1: Detected asset ADJUST rows */}
      <div className="mt-4">
        <div className="mb-2 flex items-center justify-between">
          <span className="field-label !mb-0">Detected holding adjustments ({candidates.length})</span>
          {candidates.length > 0 && (
            <div className="flex gap-2 text-[11px]">
              <button type="button" className="text-cyan hover:underline" onClick={() => toggleAll(true)}>All</button>
              <button type="button" className="text-muted hover:underline" onClick={() => toggleAll(false)}>None</button>
            </div>
          )}
        </div>
        {candidates.length === 0 ? (
          <div className="rounded-xl bg-line/[.03] px-3.5 py-3 text-xs text-muted ring-1 ring-line/5">
            No holding <code className="text-[11px]">ADJUST</code> transactions found. Use the date rows below to add splits directly.
          </div>
        ) : (
          <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
            {candidates.map((c) => {
              const checked = !!selected[c.txnId];
              return (
                <label
                  key={c.txnId}
                  className={cx(
                    "flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-xs ring-1 transition-colors",
                    checked ? "bg-amber/10 ring-amber/30" : "bg-line/[.03] ring-line/5 hover:bg-line/[.05]"
                  )}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => setSelected((s) => ({ ...s, [c.txnId]: e.target.checked }))}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <b className="text-ink">{sym(c.assetId)}</b>
                      <span className="text-muted">{fmtDateShort(c.date)}</span>
                      <span className="chip !bg-amber/15 !text-amber !text-[10px]">{fmtRatioLabel(c.ratio)}</span>
                    </div>
                    <div className="mt-0.5 text-muted">
                      <span className="num">{fmtNum(c.preQty)}</span> → <b className="num text-ink">{fmtNum(c.postQty)}</b>
                      <span className="ml-1.5">(×{fmtNum(c.ratio)})</span>
                      {c.note && <span className="ml-1.5">· {c.note}</span>}
                    </div>
                  </div>
                </label>
              );
            })}
          </div>
        )}
      </div>

      {/* Section 2: Add splits by date */}
      <div className="mt-5 border-t hairline pt-4">
        <div className="mb-2 flex items-center justify-between">
          <span className="field-label !mb-0">Add splits by date</span>
          <button
            type="button"
            className="btn btn-sm"
            disabled={!assetList.length}
            onClick={() => setRows((cur) => [...cur, makeRow(assetList[0]?.id || "")])}
          >
            <Plus size={12} /> Add row
          </button>
        </div>
        {rows.length === 0 ? (
          <div className="text-xs text-muted">Click <b>Add row</b> to insert a split on a specific date.</div>
        ) : (
          <div className="space-y-2.5">
            {rows.map((r) => {
              const pv = previewRow(r);
              return (
                <div key={r.key} className="rounded-xl bg-line/[.03] p-3 ring-1 ring-line/5">
                  <div className="grid gap-2 sm:grid-cols-[1.2fr_1fr_0.9fr_auto]">
                    <select
                      className="input !py-1.5 !text-xs"
                      value={r.assetId}
                      onChange={(e) => updateRow(r.key, { assetId: e.target.value })}
                      aria-label="Asset"
                    >
                      {assetList.map((a) => (
                        <option key={a.id} value={a.id}>{a.symbol.toUpperCase()} — {a.name || a.type}</option>
                      ))}
                    </select>
                    <input
                      className="input !py-1.5 !text-xs"
                      type="date"
                      value={r.date}
                      onChange={(e) => updateRow(r.key, { date: e.target.value })}
                      aria-label="Split date"
                    />
                    <AmountInput
                      value={r.ratio}
                      onChange={(v) => updateRow(r.key, { ratio: v })}
                      placeholder="Ratio (e.g. 10)"
                      className="!py-1.5 !text-xs"
                      aria-label="Split ratio"
                    />
                    <button type="button" className="icon-btn justify-self-end hover:!text-neg" title="Remove row" onClick={() => removeRow(r.key)}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {[{ l: "2:1", v: "2" }, { l: "5:1", v: "5" }, { l: "10:1", v: "10" }, { l: "1:5", v: "0.2" }, { l: "1:10", v: "0.1" }].map((p) => (
                      <button
                        key={p.l}
                        type="button"
                        onClick={() => updateRow(r.key, { ratio: p.v })}
                        className={cx("rounded-md px-1.5 py-0.5 text-[10px] font-semibold ring-1 ring-line/10 hover:bg-line/5",
                          r.ratio === p.v && "bg-amber/15 text-amber ring-amber/30")}
                      >
                        {p.l}
                      </button>
                    ))}
                    <span className="ml-auto text-[11px]">
                      {pv.valid ? (
                        <span className="text-pos">
                          {fmtNum(pv.preQty)} → <b>{fmtNum(pv.postQty)} {sym(r.assetId)}</b> ({fmtRatioLabel(pv.ratio)})
                        </span>
                      ) : pv.reason ? (
                        <span className="text-amber">{pv.reason}</span>
                      ) : (
                        <span className="text-muted">Enter ratio (0.1 for 1:10 reverse)</span>
                      )}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
}
