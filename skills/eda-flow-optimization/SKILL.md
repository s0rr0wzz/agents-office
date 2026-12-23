---
name: eda-flow-optimization
description: Semiconductor RTL, Tcl/Python scripting, EDA toolchain tuning, and PPA optimization methodology for IC & EDA Flow
departments: [ic]
---
# IC & EDA Flow Optimization Playbook

Use this for RTL review, Tcl/Python EDA automation, Synthesis/PnR/CTS/STA tuning, QoR/PPA debugging, or tool recipe design.

## Structure
1. **Root Cause / Objective** — state the exact bottleneck (WNS/TNS, congestion, dynamic/leakage power, area, runtime, CDC/lint, or DRC/LVS).
2. **Recommended Flow / Tool Changes** — exact, tool-specific commands/flags (Synopsys DC/FC/ICC2/PrimeTime/VCS, Cadence Genus/Innovus/Tempus/Xcelium, Siemens Calibre, or OpenROAD/Yosys) or clean RTL/Tcl/Python code.
3. **Expected PPA & Runtime Impact** — explicit trade-offs across Performance (Fmax/WNS/TNS), Power, Area, and Turnaround Time (TAT).
4. **Verification & Sign-off Guardrails** — what must be re-checked after the change (LEC/Formality, CDC/RDC, multi-corner STA, DRC/LVS, UVM regression).

## Rules
- Name exact tool & version assumptions when citing `app_options`, attributes, or flags; mark version-sensitive options clearly.
- Prefer clean, reproducible Tcl/Python snippets with clear comments over vague prose.
- Never sacrifice sign-off correctness (hold, CDC, DRC/LVS, LEC) for speed or area gains.
