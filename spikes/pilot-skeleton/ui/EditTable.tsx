// A small editable table: each cell commits on blur or Enter. Values are text; columns parse them.
export interface Col<T> {
  key: string;
  label: string;
  get: (row: T) => string;
  /** Turns the typed text into a patch; omit for read-only columns. */
  parse?: (text: string) => Record<string, unknown>;
  kind?: 'text' | 'bool';
  width?: string;
}

interface Props<T extends { id: string }> {
  rows: readonly T[];
  cols: Col<T>[];
  onCommit?: (id: string, patch: Record<string, unknown>) => void;
  onRemove?: (id: string) => void;
  onAdd?: () => void;
  addLabel?: string;
  flagged?: Set<string>;
}

export function EditTable<T extends { id: string }>({ rows, cols, onCommit, onRemove, onAdd, addLabel, flagged }: Props<T>) {
  const commit = (row: T, col: Col<T>, text: string) => {
    if (!col.parse || !onCommit || text === col.get(row)) return;
    onCommit(row.id, col.parse(text));
  };
  return (
    <div class="table-wrap">
      <table class="edit">
        <thead>
          <tr>
            {cols.map((c) => <th key={c.key} style={c.width ? { width: c.width } : undefined}>{c.label}</th>)}
            {onRemove && <th class="narrow" />}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} class={flagged?.has(r.id) ? 'flagged' : ''}>
              {cols.map((c) => (
                <td key={c.key}>
                  {!c.parse || !onCommit ? <span class="ro">{c.get(r)}</span>
                    : c.kind === 'bool' ? (
                      <input type="checkbox" checked={c.get(r) === 'true'}
                        onChange={(e) => commit(r, c, String((e.currentTarget as HTMLInputElement).checked))} />
                    ) : (
                      <input key={`${r.id}:${c.get(r)}`} defaultValue={c.get(r)}
                        onBlur={(e) => commit(r, c, (e.currentTarget as HTMLInputElement).value.trim())}
                        onKeyDown={(e) => { if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur(); }} />
                    )}
                </td>
              ))}
              {onRemove && <td class="narrow"><button class="icon" title="Remove" onClick={() => onRemove(r.id)}>×</button></td>}
            </tr>
          ))}
        </tbody>
      </table>
      {onAdd && <button class="add" onClick={onAdd}>+ {addLabel ?? 'Add row'}</button>}
    </div>
  );
}

/** Parsers for common column types. Empty text clears an optional field. */
export const asText = (key: string) => (t: string) => ({ [key]: t === '' ? undefined : t });
export const asList = (key: string) => (t: string) => ({ [key]: t.split(';').map((x) => x.trim()).filter(Boolean) });
export const asNumber = (key: string) => (t: string) => ({ [key]: t === '' ? undefined : Number(t) });
export const asBool = (key: string) => (t: string) => ({ [key]: t === 'true' });
