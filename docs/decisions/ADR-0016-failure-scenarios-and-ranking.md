# ADR-0016: Failure scenarios, resilience metrics and an explicit ranking

Status: Proposed (pilot 4.1, 2026-12-08; David to review)
Date: 2026-12-08

## Context

David, testing the HP air example: a basic single spine came out on top. Diagnosis:
- "top" was only a sort by valves, so the least hardware won;
- the failure tests were lenient: one pipe or fitting broken, with no isolation, and no compartment, side, equipment or supporting-system loss;
- redundancy, flow and weight were not measured;
- the generic boat feeds the spine from both ends (bottle groups fwd and aft), so a single break never splits it.

## Decision

1. **G8 isolation valves.** A valve sits at every item end of a pipe. There is a root valve where a branch leaves the main, and a stop valve at each WT bulkhead crossed. Tees have none. Each pipe is split into pieces at its valves; an **isolation section** is a set of pieces joined through tees.
2. **Scenarios.** Consumers inside the damage are listed separately and not counted as lost:
   - **isolated leak** (each section shut in): consumers whose own branch leaves the section are isolated with it in any design, and only those beyond count;
   - **compartment loss**: everything in the compartment, and every pipe passing through it;
   - **side damage**: one side of a compartment, to just past the centreline (INVENTED extent), so a centreline main is inside either side's damage;
   - **equipment loss**: each source or storage item alone;
   - **supporting-system loss**: every item that needs that system;
   - **all sources lost.**
3. **Metrics added:** worst and average leak, number of sections, worst compartment / side / equipment / supporting-system loss, the share of vital and of all consumers with two independent routes (vertex-disjoint, beyond their own branch), flow × length and peak flow (demand routed from the nearest supply; size bands follow), and a weight index (INVENTED factors).
4. **Design rules** gain a template: "consumers of class X keep supply in scenario S". Starter rules:
   - D1 vital consumers survive an isolated leak;
   - D2 storage-only consumers keep supply with all sources lost;
   - D3 worst leak ≤ 6 consumers lost beyond the section;
   - D4 vital consumers survive compartment loss: off by default.
5. **Ranking is explicit.**
   - A **trade-off set** (★): no other option is at least as good on every chosen criterion and better on one.
   - A **weighted score** (0–100) from criteria and weights the engineer chooses, always shown, and the default sort. The defaults are equal weights on weight index, bulkhead penetrations, valves, worst leak, worst compartment loss and vital redundancy.

## Consequences

- **Generic boat (storage at both ends):** 16 of 32 options meet the rules. The spine (92) and the ring (87) are both in the trade-off set: the spine is cheaper and equally resilient to single failures, and the ring has better vital redundancy (69 % against 62 %). With resilience weighted ×5, the ring leads (96 against 95).
- **Storage at one end only:** the ring options lead (85, 81). The cheaper spine options fail D1 and D3, because a single leak cuts off 16 consumers beyond it.
- **Layout finding:** D4, and a "vital survive side damage" rule, fail every option. The fwd MBT blow depends on the fwd bottle group alone. That is a layout matter, not a topology one.
- **Not modelled:**
  - double failures;
  - pressure drop and flow capacity (beyond the flow × length proxy);
  - valve operability and maintenance access;
  - realistic damage extents.

## Alternatives considered

- **Tuning the rules or weights so a ring wins:** rejected. The tool should show why it ranks as it does.
- **A single hidden score:** rejected. The weights are visible and editable, and the trade-off set needs no weights.
