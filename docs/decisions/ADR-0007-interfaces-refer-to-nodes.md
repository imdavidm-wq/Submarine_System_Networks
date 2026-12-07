# ADR-0007: Interfaces refer to nodes; system coupling is derived

Status: Accepted (G0, 2026-12-07)
Date: 2026-12-07

## Context

The draft defines `interface {id, from, to, kind}` without saying whether `from` and `to` are systems or nodes. The HP air sketch (findings F4) recorded two interfaces at system level (EL→HP, HP→HY), but both were already visible in the network: the compressors belong to both S-HP and S-EL with EL edges from the switchboard, and the hydraulic top-up node belongs to both S-HP and S-HY. A system-level interface therefore duplicated information and could disagree with it. [Mukti2022] §5.5 likewise shows HP coupling to adjacent systems through shared component nodes [E].

## Decision

- System-to-system coupling is **derived** from nodes listed in more than one system and is never stored.
- A stored `interface` is kept only for a dependency with no physical connection in the model (for example control or signal dependencies at concept stage). Its `from` and `to` are **node** ids, and `kind` comes from the data dictionary (ADR-0004).

## Consequences

- No duplicate truth for coupling; M05 builds its matrix from shared nodes plus stored interfaces.
- Interfaces are rarer and clearer.

## Alternatives considered

- System-level interfaces only: rejected. They can contradict the network and hide which component carries the dependency.
