# ARCHITECTURE_FREEZE.md
**Version:** 1.0.0
**Status:** LOCKED

## 🛑 The Non-Negotiables
Any AI suggesting deviations from this list must be rejected.
- ✓ **NO C++ or Redpanda/Kafka** (Direct Python async pipeline for MVP).
- ✓ **NO Relational Databases** (Stateless/In-memory only).
- ✓ **NO REST Polling** (WebSockets strictly enforced).
- ✓ **NO UI Debates** (Single 3D Dashboard + Tailwind Alert Panel).

## 🧱 The Frozen Stack
*   **Frontend:** React 18, Vite, Tailwind CSS, React Three Fiber, Yuka.js
*   **Backend:** Python 3.11, FastAPI, Pydantic, Scikit-Learn, ChromaDB
*   **Communication:** WebSockets (Push-only)
*   **Simulation:** Python `asyncio`