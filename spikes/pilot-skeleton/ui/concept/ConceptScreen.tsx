// Concept screen: lay out the boat, tick the architecture choices, compare the generated options.
import { useMemo, useState } from 'preact/hooks';
import type { Concept } from '../../model/concept';
import { evaluateAll, nonDominated, type Evaluation, type Outputs } from '../../app/concept/evaluate';
import { Profile } from './Profile';
import { Choices, OptionSummary, OptionsTable, RulesPanel, TradeChart } from './Explore';

export function ConceptScreen({ concept, onChange, onSaveVariant }: {
  concept: Concept; onChange: (c: Concept) => void; onSaveVariant: (ev: Evaluation) => void;
}) {
  const evals = useMemo(() => evaluateAll(concept), [concept]);
  const [x, setX] = useState<keyof Outputs>('valves');
  const [y, setY] = useState<keyof Outputs>('worstLost');
  // Deep link: #explore opens step 2, #explore-select also opens the first option (handy for review and testing).
  const hash = typeof location === 'undefined' ? '' : location.hash;
  const [selected, setSelected] = useState<string | null>(() => (hash.includes('select') ? evaluateAll(concept)[0]?.key ?? null : null));
  const [step, setStep] = useState<'layout' | 'explore'>(hash.includes('explore') ? 'explore' : 'layout');
  const keep = useMemo(() => nonDominated(evals, x, y), [evals, x, y]);
  const sel = evals.find((e) => e.key === selected) ?? null;

  return (
    <div class="concept">
      <div class="steps">
        <button class={step === 'layout' ? 'active' : ''} onClick={() => setStep('layout')}>1 · Lay out the boat</button>
        <button class={step === 'explore' ? 'active' : ''} onClick={() => setStep('explore')}>2 · Explore HP air architectures ({evals.length} options)</button>
        <span class="hint">HP air only · the boat, dimensions and rules are INVENTED placeholders · every output is an early-stage estimate for comparison</span>
      </div>

      {step === 'layout' && (
        <section class="card">
          <h3>Layout <span class="hint">where things are, nothing more: no pipes, no IDs</span></h3>
          <Profile layout={concept.layout} onChange={(l) => onChange({ ...concept, layout: l })} />
          <div class="bar">
            <button class="primary" onClick={() => setStep('explore')}>Next: explore architectures →</button>
          </div>
        </section>
      )}

      {step === 'explore' && (
        <>
          <div class="explore-top">
            <section class="card"><Choices concept={concept} onChange={onChange} count={evals.length} /></section>
            <section class="card">
              <h3>Trade-offs <span class="hint">click a point</span></h3>
              <TradeChart evals={evals} x={x} y={y} setX={setX} setY={setY} selected={selected} onSelect={setSelected} keep={keep} />
            </section>
          </div>
          {sel && (
            <section class="card">
              <div class="bar">
                <button onClick={() => setSelected(null)}>× Close</button>
                <button onClick={() => onSaveVariant(sel)} title="Add this generated system to the project as a variant for the detailed views">Save as variant</button>
              </div>
              <OptionSummary ev={sel} baseline={evals[0] ?? null} />
              <Profile layout={concept.layout} evaluation={sel} />
            </section>
          )}
          <section class="card">
            <h3>All options</h3>
            <OptionsTable evals={evals} selected={selected} onSelect={setSelected} keep={keep} />
          </section>
          <section class="card">
            <details>
              <summary><b>Detail rules and dimensions</b> (the "devil in the detail", applied automatically)</summary>
              <RulesPanel concept={concept} onChange={onChange} />
            </details>
          </section>
        </>
      )}
    </div>
  );
}
