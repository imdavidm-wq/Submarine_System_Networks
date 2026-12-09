// Step 1, left: the single system's definition and its equipment library (types with specs).
import type { Concept, EquipmentType, SystemDef } from '../../model/concept';
import { CATEGORIES, CRITICALITIES, DUTIES } from '../../model/concept';
import { conversionLevel } from '../../plugins/M10/generate';

const num = (v: string) => (v.trim() === '' ? undefined : Number(v));

export function SystemPanel({ concept, onChange }: { concept: Concept; onChange: (c: Concept) => void }) {
  const s = concept.system;
  const setSys = (p: Partial<SystemDef>) => onChange({ ...concept, system: { ...s, ...p } });
  const setType = (i: number, p: { [K in keyof EquipmentType]?: EquipmentType[K] | undefined }) => {
    const next = concept.library.map((t, j) => {
      if (j !== i) return t;
      const merged = { ...t, ...p } as EquipmentType & Record<string, unknown>;
      for (const k of Object.keys(merged)) if (merged[k] === undefined) delete merged[k];
      return merged as EquipmentType;
    });
    onChange({ ...concept, library: next });
  };
  const used = new Set(concept.layout.items.map((i) => i.type));
  const addType = () => {
    let n = 1;
    while (concept.library.some((t) => t.type === `type-${n}`)) n++;
    onChange({ ...concept, library: [...concept.library, { type: `type-${n}`, label: `New consumer ${n}`, category: 'consumer', level: s.supplyLevel, criticality: 'non-vital', duty: 'intermittent', demand: 1, interfaces: [], letter: 'N', colour: '#475569' }] });
  };

  return (
    <div class="system-panel">
      <h3>System <span class="hint">one system per model</span></h3>
      <div class="form-grid">
        <label>Name <input value={s.name} onChange={(e) => setSys({ name: (e.currentTarget as HTMLInputElement).value })} /></label>
        <label>Carrier <input value={s.carrier} onChange={(e) => setSys({ carrier: (e.currentTarget as HTMLInputElement).value })} /></label>
        <label>Supply level <input type="number" value={s.supplyLevel} onChange={(e) => setSys({ supplyLevel: Number((e.currentTarget as HTMLInputElement).value) })} /> <span>{s.unit}</span></label>
        <label>Unit <input class="short" value={s.unit} onChange={(e) => setSys({ unit: (e.currentTarget as HTMLInputElement).value })} /></label>
        <label>Standard conversion levels <input value={s.levels.join(', ')} onChange={(e) => setSys({ levels: (e.currentTarget as HTMLInputElement).value.split(',').map((x) => Number(x.trim())).filter((x) => Number.isFinite(x)).sort((a, b) => b - a) })} /></label>
        <label>Weight index factors <span class="badge exp">INVENTED</span>
          {Object.keys(s.weightFactors?.bands ?? {}).map((b) => (
            <span key={b}> {b} <input class="tiny" type="number" step="0.1" value={s.weightFactors!.bands[b]} onChange={(e) => setSys({ weightFactors: { ...s.weightFactors!, bands: { ...s.weightFactors!.bands, [b]: Number((e.currentTarget as HTMLInputElement).value) } } })} /></span>
          ))}
          {s.weightFactors && <> · valve <input class="tiny" type="number" value={s.weightFactors.valve} onChange={(e) => setSys({ weightFactors: { ...s.weightFactors!, valve: Number((e.currentTarget as HTMLInputElement).value) } })} />
          · hull penetration <input class="tiny" type="number" value={s.weightFactors.hullPen} onChange={(e) => setSys({ weightFactors: { ...s.weightFactors!, hullPen: Number((e.currentTarget as HTMLInputElement).value) } })} /></>}
        </label>
        <label>Conversion needed below supply by more than <input class="short" type="number" value={s.tolerance} onChange={(e) => setSys({ tolerance: Number((e.currentTarget as HTMLInputElement).value) })} /> {s.unit}</label>
      </div>

      <h3>Equipment library <span class="badge exp">INVENTED specs</span></h3>
      <p class="hint">Consumer specs drive the generation rules: a level below supply adds a conversion (reducing station or transformer, rule G1); storage only adds a dedicated line from storage (G2); criticality feeds the design rules; demand sets the pipe size band; interfaces are counted as links to other systems.</p>
      <div class="table-wrap">
        <table class="list lib">
          <thead><tr><th /><th>Label</th><th>Category</th><th>Level ({s.unit})</th><th>Conversion</th><th>Criticality</th><th>Duty</th><th>Demand ({s.demandUnit})</th><th>Storage only</th><th>Interfaces (,)</th><th>Placed</th><th /></tr></thead>
          <tbody>{concept.library.map((t, i) => (
            <tr key={t.type}>
              <td><input class="letter" value={t.letter} maxLength={2} style={{ background: t.colour, color: '#fff' }} onChange={(e) => setType(i, { letter: (e.currentTarget as HTMLInputElement).value })} /></td>
              <td><input value={t.label} onChange={(e) => setType(i, { label: (e.currentTarget as HTMLInputElement).value })} /></td>
              <td><select value={t.category} onChange={(e) => setType(i, { category: (e.currentTarget as HTMLSelectElement).value as EquipmentType['category'] })}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></td>
              <td><input class="short" type="number" value={t.level} onChange={(e) => setType(i, { level: Number((e.currentTarget as HTMLInputElement).value) })} /></td>
              <td class="hint">{t.category === 'consumer' ? (conversionLevel(s, t.level) === null ? 'none' : `→ ${conversionLevel(s, t.level)}`) : ''}</td>
              <td>{t.category === 'consumer' && <select value={t.criticality ?? 'non-vital'} onChange={(e) => setType(i, { criticality: (e.currentTarget as HTMLSelectElement).value as EquipmentType['criticality'] })}>{CRITICALITIES.map((c) => <option key={c}>{c}</option>)}</select>}</td>
              <td>{t.category === 'consumer' && <select value={t.duty ?? 'intermittent'} onChange={(e) => setType(i, { duty: (e.currentTarget as HTMLSelectElement).value as EquipmentType['duty'] })}>{DUTIES.map((c) => <option key={c}>{c}</option>)}</select>}</td>
              <td>{t.category === 'consumer' && <input class="short" type="number" step="0.1" value={t.demand ?? ''} onChange={(e) => setType(i, { demand: num((e.currentTarget as HTMLInputElement).value) })} />}</td>
              <td>{t.category === 'consumer' && <input type="checkbox" checked={Boolean(t.storageOnly)} onChange={(e) => setType(i, { storageOnly: (e.currentTarget as HTMLInputElement).checked || undefined })} />}</td>
              <td><input value={t.interfaces.join(', ')} onChange={(e) => setType(i, { interfaces: (e.currentTarget as HTMLInputElement).value.split(',').map((x) => x.trim()).filter(Boolean) })} /></td>
              <td class="num">{concept.layout.items.filter((x) => x.type === t.type).reduce((n, x) => n + x.count, 0) || ''}</td>
              <td>{!used.has(t.type) && <button class="icon" title="Remove type" onClick={() => onChange({ ...concept, library: concept.library.filter((_, j) => j !== i) })}>×</button>}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <button class="add" onClick={addType}>+ Add equipment type</button>
    </div>
  );
}
