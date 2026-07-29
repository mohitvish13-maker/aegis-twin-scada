# TECH_DEBT.md: Production Scaling Backlog

| Feature | Reason Deferred | Priority |
| :--- | :--- | :--- |
| **Real ChromaDB RAG** | MVP utilizes stubbed statutory text for demo stability. Full vector retrieval deferred to avoid dependency bloat. | High |
| **C++ Socket Proxy** | Replaced with pure Python async loop to simplify container orchestration for the presentation. | Medium |
| **Redpanda Broker** | Deferred in favor of direct FastAPI WebSocket broadcasting to reduce JVM/memory footprint on local hardware. | Medium |