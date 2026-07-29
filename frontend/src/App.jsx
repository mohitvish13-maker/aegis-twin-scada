import { useEffect, useState } from "react";
import TwinCanvas from "./components/3d/TwinCanvas";
import TelemetryPanel from "./components/ui/TelemetryPanel";
import AgentTerminal from "./components/ui/AgentTerminal"; // We will build this next!

export default function App() {
  const [telemetryMap, setTelemetryMap] = useState({});
  const [activeZone, setActiveZone] = useState("zone-1");
  const [operationMode, setOperationMode] = useState("nominal"); // "nominal" or "simulation"

  useEffect(() => {
    const ws = new WebSocket("ws://localhost:8000/ws/telemetry");
    ws.onmessage = (event) => {
      console.log("RAW WS DATA:", event.data);

      try {
        const parsed = JSON.parse(event.data);
        const data = typeof parsed === "object" && parsed !== null ? parsed : {};
        const normalized = {
          ...data,
          workers: Array.isArray(data?.workers) ? data.workers : [],
          plume_radius: Number(data?.plume_radius ?? 0),
          AQI_level: Number(data?.AQI_level ?? 0),
        };
        const zoneId = normalized?.zone_id || "zone-3";

        console.log("NORMALIZED WS DATA:", normalized);
        setTelemetryMap((prev) => ({ ...prev, [zoneId]: normalized }));

        if (normalized?.evacuation_required === true) {
          setActiveZone(zoneId);
        }
      } catch (err) {
        console.error("Failed to parse telemetry:", err);
      }
    };
    return () => ws.close();
  }, []);

  return (
    // The main container: strictly fills the screen, no scrolling
    <div className="flex h-screen w-screen bg-[#09090b] text-zinc-100 overflow-hidden font-mono border-2" style={{ borderColor: operationMode === "simulation" ? "#ef4444" : "#10b981" }}>
      
      {/* MODE BANNER: Display current operation mode */}
      <div className={`absolute top-0 left-0 right-0 h-8 flex items-center justify-center text-xs font-bold tracking-widest ${
        operationMode === "simulation" 
          ? 'bg-red-950/50 text-red-400 border-b border-red-500' 
          : 'bg-emerald-950/50 text-emerald-400 border-b border-emerald-500'
      } z-50`}>
        {operationMode === "simulation" 
          ? "🔴 MODE: SIMULATION (EMERGENCY)" 
          : "🟢 MODE: LIVE SCADA (NOMINAL)"}
      </div>
      
      {/* LEFT PANEL: The HUD (Fixed Width) */}
      <div className="w-[400px] border-r border-zinc-800 bg-[#09090b] flex-shrink-0 flex flex-col z-10 overflow-y-auto mt-8">
        <TelemetryPanel telemetry={telemetryMap[activeZone]} activeZone={activeZone} />
      </div>

      {/* RIGHT PANEL: Canvas + Terminal Container */}
      <div className="flex-1 flex flex-col relative h-full min-h-0 mt-8">
        
        {/* TOP RIGHT: 3D Canvas Area */}
        <div className="flex-1 relative min-h-0 bg-[#0b1020] bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px]">
          <TwinCanvas telemetryMap={telemetryMap} activeZone={activeZone} setActiveZone={setActiveZone} />
        </div>

        {/* BOTTOM RIGHT: The AI Terminal & Manual Controls */}
        <div className="h-72 flex-shrink-0 min-h-0 border-t border-zinc-800 bg-[#050505]">
          <AgentTerminal
            activeData={telemetryMap[activeZone]}
            telemetryMap={telemetryMap}
            setTelemetryMap={setTelemetryMap}
            operationMode={operationMode}
            setOperationMode={setOperationMode}
          />
        </div>
        
      </div>
    </div>
  );
}