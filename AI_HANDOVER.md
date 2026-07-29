# AI SYSTEM HANDOVER CONTEXT 
**Project:** Industrial Digital Twin & Autonomous SCADA Dashboard
**Target:** Hackathon Submission

## 🏗️ System Architecture
This is an air-gapped, real-time industrial safety dashboard featuring:
1. **Frontend (React + Tailwind):** A strict 3-panel flexbox layout. Left side is the Telemetry HUD. Top right is the Three.js 3D canvas. Bottom right is the AI Agent Terminal.
2. **Digital Twin (Three.js):** Renders a 3D factory. Uses A* (A-Star) pathfinding on a predefined node graph to draw Manhattan-style escape routes (`routingGraph.js`).
3. **Backend (Python FastAPI + WebSockets):** Generates live SCADA telemetry data and streams it to the frontend. Has a global `SIMULATION_STATE` to toggle between "nominal" and "crisis" modes.
4. **Local LLM Integration:** Uses a locally hosted Ollama instance (Llama 3.2) to provide offline, air-gapped safety recommendations in the terminal based on the live JSON telemetry.

## 🚨 Active Blockers / Current Tasks
*   **Ambient Dual-Route Display:** During nominal state, render ambient traffic/access paths from both MAIN_GATE and EAST_EXIT.
*   **Multi-Zone Plume Contagion:** As plume_radius grows, flag any node/zone encompassed by the radius as an active hazard zone.
*   **High-Contrast Route Styling:** Replace the faint cyan line with a thick, high-contrast neon material (e.g., #00FF66).

## ✅ Resolved Tasks (Do not modify these, for context only)
*   [FIXED] LLM Guardrail Refusal: System prompt updated to override safety blocks.
*   [FIXED] UI Layout Overflow: Manual override buttons are now scrolling cleanly.
*   [FIXED] Zone Desynchronization: Frontend HUD now auto-focuses on the critical zone.
*   [FIXED] WebSocket Deadlock: Repaired the JSON serialization crash in the Python backend.
*   [FIXED] Pathfinding Coordinates: Backend now passes explicit node string names (e.g., "INT_CENTER") instead of raw 3D vectors.
## 📝 Instructions for Copilot
When generating code, prioritize exact file paths, strict React state management, and ensuring the UI remains dark-themed and sci-fi aesthetic.