const ZONE_NAMES = {
  "zone-1": "Primary Cooling Manifold",
  "zone-2": "Storage Sector",
  "zone-3": "Ventilation Alpha",
  "zone-4": "Loading Dock",
};

export default function TelemetryPanel({ telemetry, activeZone }) {
  const selectedTelemetry = telemetry ?? {};
  const pressure = selectedTelemetry?.scada?.pressure_psi ?? selectedTelemetry?.pressure_psi;
  const temp = selectedTelemetry?.scada?.temperature_c ?? selectedTelemetry?.temperature_c;
  const methane = selectedTelemetry?.environmental?.gas_methane_ppm ?? selectedTelemetry?.gas_methane_ppm;
  const h2s = selectedTelemetry?.environmental?.gas_h2s_ppm ?? selectedTelemetry?.gas_h2s_ppm;
  const workersDetected = selectedTelemetry?.vision?.workers_detected ?? 0;

  // 2. Extract the AI Machine Learning outputs
  const riskScore = selectedTelemetry?.compound_risk_score ?? 0.0;
  const isEvacuation = selectedTelemetry?.evacuation_required ?? false;
  
  // Handle compliance alerts (if your backend sends them as a string or array)
  const alerts = Array.isArray(selectedTelemetry?.compliance_alerts) 
    ? selectedTelemetry.compliance_alerts 
    : (selectedTelemetry?.compliance_alerts ? [selectedTelemetry.compliance_alerts] : []);

  return (
    <div className={`relative z-10 w-full min-w-0 bg-[#18181b]/90 backdrop-blur-md border transition-all duration-500 shadow-2xl rounded-sm font-mono text-[#e4e4e7] ${
      isEvacuation ? 'border-red-500 shadow-[0_0_30px_rgba(239,68,68,0.3)]' : 'border-[#3f3f46]'
    }`}>
      
      <div className={`p-3 border-b border-[#3f3f46] transition-colors duration-500 ${isEvacuation ? 'bg-red-950/80' : 'bg-[#27272a]/80'}`}>
        <h1 className="text-lg font-bold tracking-widest text-[#60a5fa] uppercase">Telemetry HUD</h1>
        <div className="mt-2 inline-flex w-full items-center justify-between border border-[#52525b] bg-[#0f172a]/80 px-3 py-2 text-[11px] font-bold uppercase tracking-[0.25em] text-[#fbbf24]">
          <span>TARGET SECTOR:</span>
          <span>{ZONE_NAMES[activeZone] || "Awaiting Signal..."}</span>
        </div>
        <p className="text-xs text-[#a1a1aa] mt-1">
          {telemetry ? 'Live WebSocket Feed: Active' : 'Awaiting Connection...'}
        </p>
      </div>

      <div className="p-4 space-y-6">
        
        {/* --- AI RISK ENGINE SECTION --- */}
        <div className="bg-[#09090b] p-4 border border-purple-500/30 overflow-hidden">
          <div className="h-1 w-full bg-gradient-to-r from-purple-600 to-blue-500"></div>
          
          <div className="flex justify-between items-center mb-3">
            <span className="text-sm font-bold text-purple-400 tracking-widest uppercase">AI Risk Engine</span>
            <span className={`text-xs font-bold px-2 py-1 ${isEvacuation ? 'bg-red-500/20 text-red-500 animate-pulse' : 'bg-emerald-500/10 text-emerald-400'}`}>
              {isEvacuation ? "EVACUATION" : "NOMINAL"}
            </span>
          </div>
          
          <div className="flex items-end gap-2">
            <div className={`text-4xl font-bold ${isEvacuation ? 'text-red-500' : 'text-zinc-100'}`}>
              {riskScore.toFixed(1)}
            </div>
            <div className="text-sm text-zinc-500 mb-1">/ 100.0</div>
          </div>

          {/* AI Compliance Alerts */}
          {alerts.length > 0 && (
            <div className="mt-4 pt-3 border-t border-red-900/50 text-xs text-red-400 font-semibold space-y-1">
              {alerts.map((alert, idx) => (
                <div key={idx}>⚠️ {alert}</div>
              ))}
            </div>
          )}
        </div>

        {/* --- VISION AI CCTV Section --- */}
        <div className={`p-4 border ${workersDetected > 0 ? 'border-yellow-400 shadow-[0_0_0_1px_rgba(250,204,21,0.35)]' : 'border-[#27272a]'} bg-[#060606]`}>
          <div className="flex justify-between border-b border-[#3f3f46] pb-1 mb-3">
            <span className="text-xs font-semibold tracking-widest text-[#d4d4d8] uppercase">VISION AI</span>
            <span className={`text-[11px] font-bold px-2 py-1 ${workersDetected > 0 ? 'bg-yellow-500/15 text-yellow-300' : 'bg-emerald-500/10 text-emerald-400'}`}>
              {workersDetected > 0 ? 'WATCHLIST' : 'CLEAR'}
            </span>
          </div>

          <div
            className="overflow-hidden border border-[#27272a] bg-[#020202]"
            style={{
              backgroundImage: 'linear-gradient(rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.04) 1px, transparent 1px), radial-gradient(circle at center, rgba(255,255,255,0.08), transparent 60%)',
              backgroundSize: '12px 12px, 12px 12px, cover',
            }}
          >
            <div className="p-4 min-h-[120px] flex flex-col justify-between">
              <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.3em] text-[#71717a]">
                <span>CCTV FEED</span>
                <span>LIVE STATIC</span>
              </div>
              <div className="mt-6 flex items-end justify-between gap-4">
                <div>
                  <div className="text-[11px] uppercase tracking-widest text-[#71717a]">Workers Detected</div>
                  <div className="text-4xl font-bold text-zinc-100">{workersDetected}</div>
                </div>
                <div className="text-right text-[11px] text-[#a1a1aa] max-w-[150px]">
                  {workersDetected > 0 ? 'Motion lock engaged. Personnel present in the monitored zone.' : 'No personnel currently visible in the monitored frame.'}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* --- SCADA Section --- */}
        <div>
          <div className="flex justify-between border-b border-[#3f3f46] pb-1 mb-2">
            <span className="text-xs font-semibold tracking-widest text-[#d4d4d8] uppercase">Scada Metrics</span>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-[#09090b] p-2 border border-[#27272a]">
              <div className="text-[10px] text-[#71717a] uppercase">Pressure</div>
              <div className="text-sm">{pressure ? pressure.toFixed(2) : '--'} PSI</div>
            </div>
            <div className="bg-[#09090b] p-2 border border-[#27272a]">
              <div className="text-[10px] text-[#71717a] uppercase">Temp</div>
              <div className="text-sm text-[#fbbf24]">{temp ? temp.toFixed(1) : '--'} °C</div>
            </div>
          </div>
        </div>

        {/* --- GAS Section --- */}
        <div>
          <div className="flex justify-between border-b border-[#3f3f46] pb-1 mb-2">
            <span className="text-xs font-semibold tracking-widest text-[#d4d4d8] uppercase">Gas Sensors</span>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-[#09090b] p-2 border border-[#27272a]">
              <div className="text-[10px] text-[#71717a] uppercase">Methane</div>
              <div className="text-sm">{methane ? methane.toFixed(1) : '--'} PPM</div>
            </div>
            <div className="bg-[#09090b] p-2 border border-[#27272a]">
              <div className="text-[10px] text-[#71717a] uppercase">H2S</div>
              <div className="text-sm">{h2s ? h2s.toFixed(1) : '--'} PPM</div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}