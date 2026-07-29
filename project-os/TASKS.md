# TASKS.md: Bounded Implementation Backlog

## Epic 1: Shared Contracts & Telemetry Simulator
*   [x] **Task 1.1:** Define Pydantic schemas in `shared/schemas/telemetry.py` for standardizing data across the stack.
*   [ ] **Task 1.2:** Build `backend/app/core/simulator.py` to generate synthetic multivariable telemetry (SCADA, gas, worker coords) asynchronously.

## Epic 2: FastAPI & WebSocket Hub
*   [ ] **Task 2.1:** Initialize `backend/app/main.py` and configure the ASGI network loop.
*   [ ] **Task 2.2:** Build the `/ws/telemetry` and `/ws/alerts` WebSocket endpoints.

## Epic 3: AI Risk Engine & Compliance RAG
*   [ ] **Task 3.1:** Implement `IsolationForest` in `backend/app/services/risk_engine.py` for anomaly detection.
*   [ ] **Task 3.2:** Build natural language permit cross-referencing logic and integrate ChromaDB for the Indian Factories Act, 1948.

## Epic 4: 3D Digital Twin (React Three Fiber)
*   [ ] **Task 4.1:** Initialize Vite + React Three Fiber canvas.
*   [ ] **Task 4.2:** Load `.glb` structure and bind incoming WebSocket data to state-driven material colors.

## Epic 5: Dynamic Escape Routing
*   [ ] **Task 5.1:** Implement Yuka.js NavMesh logic and trigger dynamic path recalculation on structural hazards.