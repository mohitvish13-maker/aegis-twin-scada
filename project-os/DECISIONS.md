# DECISIONS.md: Architectural Decision Records

## ADR-001: Streamlining Data Pipeline for Hackathon MVP
*   **Status:** Approved
*   **Context:** The initial architectural proposal suggested a complex multi-layered data stream: C++ Socket Ingestion -> Redpanda Broker -> FastAPI. While highly scalable, this introduces significant integration risks for a 48-hour timeframe.
*   **Rationale:** To maximize demo stability, the codebase will implement a direct pipeline: **Asynchronous Python Simulator -> FastAPI WebSockets -> React Client**. The C++ and Redpanda stack is moved to the technical presentation as future scope.

## ADR-002: Declarative WebGL Mesh Management
*   **Status:** Approved
*   **Context:** Rendering interactive industrial nodes while executing layout vector path shifts requires browser rendering optimization.
*   **Rationale:** We will use React Three Fiber (R3F). We will mutate structural material parameters (colors, emissive intensities) using React `useRef` to preserve the mandatory 60 FPS rendering speed, rather than mounting/unmounting components.

## ADR-003: Client-Side Graph Routing
*   **Status:** Approved
*   **Rationale:** Performing heavy Dijkstra or A* graph path calculations on the server layer adds unnecessary processing strain. We will offload navigation mesh graph manipulations directly to the client browser to sever compromised nodes in real time.