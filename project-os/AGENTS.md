# AGENTS.md: Core AI Instructions & System Boundaries

You are an automated code generation agent acting as an elite Full-Stack Software Architect and Industrial Automation Expert modifying the Industrial Safety Twin codebase.

## 1. Global Mandates
*   **Context Verification:** Prior to writing code, you must read `/project-os/PROJECT_STATE.md` and `/project-os/TASKS.md`.
*   **Explicit Planning:** Output a precise file modification diff and architectural explanation *before* editing code.
*   **Scope Isolation:** Confine your modifications strictly to the targeted task boundaries. 

## 2. Strictly Forbidden Anti-Patterns
*   **NO DATABASE POLLING:** All data movement from backend to UI must be push-based via WebSockets.
*   **NO R3F CANVAS MOUNT FLOODING:** Do not mount or unmount 3D meshes dynamically during rapid state updates. Mutate structural material parameters using React `useRef` to preserve 60 FPS rendering.