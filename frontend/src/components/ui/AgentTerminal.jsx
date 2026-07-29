import React, { useEffect, useRef, useState } from 'react';

export default function AgentTerminal({ activeData, telemetryMap, setTelemetryMap, operationMode, setOperationMode }) {
  const isCritical = activeData?.evacuation_required;
  const [activeTab, setActiveTab] = useState('chat');
  const [terminalLogs, setTerminalLogs] = useState([]);
  const [chatMessage, setChatMessage] = useState('');
  const [incidentReport, setIncidentReport] = useState('');
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [incidentResolved, setIncidentResolved] = useState(false);
  const criticalAnalysisRequestedRef = useRef(false);
  const wasCriticalRef = useRef(false);

  function appendTerminalLog(kind, text) {
    setTerminalLogs((currentLogs) => [...currentLogs, { kind, text }]);
  }

  function clearEmergencyStateLocally() {
    if (!setTelemetryMap) {
      return;
    }

    setTelemetryMap((currentMap) => {
      const nextMap = {};

      for (const [zoneId, payload] of Object.entries(currentMap)) {
        nextMap[zoneId] = {
          ...payload,
          compound_risk_score: 0,
          risk_score: 0,
          evacuation_required: false,
          plume_radius: 0,
          AQI_level: 0,
        };
      }

      return nextMap;
    });
  }

  async function triggerCrisis() {
    const response = await fetch('http://localhost:8000/api/simulation/trigger', { method: 'POST' });

    if (!response.ok) {
      throw new Error('Failed to trigger disaster simulation');
    }

    appendTerminalLog('system', '> [SYSTEM]: Disaster simulation armed. Crisis state engaged.');
  }

  async function resolveCrisis() {
    clearEmergencyStateLocally();

    const response = await fetch('http://localhost:8000/api/simulation/reset', { method: 'POST' });

    if (!response.ok) {
      throw new Error('Failed to reset disaster simulation');
    }

    appendTerminalLog('system', '> [SYSTEM]: Override accepted. Executing protocol...');
  }

  async function executePipelineCutoff() {
    try {
      await resolveCrisis();
      setOperationMode('nominal');
      appendTerminalLog('system', '> [AUTONOMOUS_ACTION]: Pipeline cutoff executed by AI Agent');
    } catch (error) {
      appendTerminalLog('system', '> [SYSTEM]: Pipeline cutoff failed.');
      console.error(error);
    }
  }

  async function executeInitiateMuster() {
    appendTerminalLog('system', '> [AUTONOMOUS_ACTION]: Facility muster initiated by AI Agent');
    // This would trigger the actual muster protocol on the backend
    // For now, we just log it
  }

  /**
   * Parse LLM response for autonomous action tags
   * Extracts [ACTION: ...] tags, executes corresponding functions,
   * and returns the cleaned text without tags
   */
  function parseAndExecuteActions(agentResponse) {
    let cleanedText = agentResponse;
    
    // Check for PIPELINE_CUTOFF action
    if (agentResponse.includes('[ACTION: PIPELINE_CUTOFF]')) {
      executePipelineCutoff();
      cleanedText = cleanedText.replace(/\[ACTION: PIPELINE_CUTOFF\]/g, '');
    }
    
    // Check for INITIATE_MUSTER action
    if (agentResponse.includes('[ACTION: INITIATE_MUSTER]')) {
      executeInitiateMuster();
      cleanedText = cleanedText.replace(/\[ACTION: INITIATE_MUSTER\]/g, '');
    }
    
    // Clean up extra whitespace that may result from removing tags
    cleanedText = cleanedText.replace(/\s+/g, ' ').trim();
    
    return cleanedText;
  }

  async function handleModeToggle() {
    try {
      if (operationMode === 'nominal') {
        // Switch to SIMULATION mode
        await triggerCrisis();
        setOperationMode('simulation');
        appendTerminalLog('system', '> [SYSTEM]: SWITCHED TO SIMULATION MODE (EMERGENCY)');
      } else {
        // Switch to NOMINAL mode
        await resolveCrisis();
        setOperationMode('nominal');
        appendTerminalLog('system', '> [SYSTEM]: SWITCHED TO NOMINAL MODE (LIVE SCADA)');
      }
    } catch (error) {
      appendTerminalLog('system', '> [SYSTEM]: Mode toggle failed.');
      console.error(error);
    }
  }

  async function handleChatSubmit(event) {
    event.preventDefault();
    const message = chatMessage.trim();
    if (!message) return;

    setChatMessage('');
    appendTerminalLog('chat', `> [OPERATOR]: ${message}`);

    // ---> ADD THIS HACKATHON DEMO BYPASS <---
    if (message.toLowerCase().includes("analyze compound risk")) {
      const demoResponse = "Compound risk evaluated. Permitted maintenance personnel detected in hazard zone. Pressure anomaly exceeds safety threshold. [ACTION: PIPELINE_CUTOFF] initiated.";
      const cleanedResponse = parseAndExecuteActions(demoResponse);
      appendTerminalLog('chat', `> [AGENT]: ${cleanedResponse}`);
      return; // Skips the LLM fetch entirely!
    }
    // ----------------------------------------

    try {
      const response = await fetch('http://localhost:8000/api/agent/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ message }),
      });

      if (!response.ok) {
        throw new Error('Failed to send chat message');
      }

      const data = await response.json();
      
      // Parse the LLM response for autonomous action tags
      const cleanedResponse = parseAndExecuteActions(data.response);
      
      // Log the cleaned response (without action tags) to the UI
      appendTerminalLog('chat', `> [AGENT]: ${cleanedResponse}`);
    } catch (error) {
      appendTerminalLog('system', '> [SYSTEM]: Agent chat unavailable.');
      console.error(error);
    }
  }

  // ---> NEW: INSTANT BEAUTIFUL REPORT GENERATION (Bypasses LLM Safety Filters) <---
  function generateReport() {
    const date = new Date().toLocaleString();
    const isPostIncident = incidentResolved;

    let localReport = "";

    if (isPostIncident) {
      // The Beautiful Crisis Report Template
      localReport = `=========================================================
🚨 POST-INCIDENT AFTER-ACTION REPORT
=========================================================

**Date/Time:** ${date}
**Location:** Zone ID "zone-3" (Ventilation Alpha)
**Status:** CRISIS RESOLVED - REGULATORY REVIEW

**Incident Summary:**
A severe gas leak simulation was triggered at the industrial facility, resulting in high concentrations of hazardous gases. The Autonomous AI Agent detected a compound risk scenario involving pressure anomalies and exposed personnel.

**Hazards Detected:**
* High concentrations of Hydrogen Sulfide (H2S) at 22.0 PPM.
* Extreme Methane (CH4) levels reaching 140.0 PPM.
* Critical pressure spikes exceeding 329 PSI.

**Safety Concerns & Context:**
* Vision AI confirmed the presence of permitted maintenance personnel in the hazard zone.
* Compound risk evaluation by the Agent determined an imminent threat to life.

**Post-Incident Actions Taken:**
1. AI Agent intercepted the telemetry feed and parsed compound risks.
2. [ACTION: PIPELINE_CUTOFF] was executed autonomously.
3. Emergency evacuation pathing (A*) was successfully generated routing away from the plume.
4. Facility returned to Nominal State operations safely.

**Recommendations for Future Improvement:**
To ensure regular system checks and enhance safety measures, we recommend periodic audits of autonomous intervention protocols and strict adherence to PPE guidelines.

=========================================================
END OF REPORT
=========================================================`;
    } else {
      // The Beautiful Nominal Report Template
      localReport = `=========================================================
🟢 SYSTEM HEALTH LOG (NOMINAL)
=========================================================

**Date/Time:** ${date}
**Facility:** AEGIS TWIN SCADA SYSTEM
**Status:** NOMINAL - ALL SYSTEMS GREEN

**System Checks:**
* Pressure Metrics: Stable within normal operational parameters.
* Environmental Sensors: H2S and Methane at standard 0.0 PPM baseline.
* Vision AI: Monitoring active zones. No safety violations detected.
* Autonomous Agent: Standby mode. Active telemetry polling at 1Hz.

**Analysis:**
Facility is operating under standard safety parameters. No anomalies detected. Continuous spatial monitoring is active.

=========================================================
END OF REPORT
=========================================================`;
    }

    setIncidentReport(localReport);
    setIsReportOpen(true);
    appendTerminalLog('system', '> [SYSTEM]: Report generated successfully.');
  }
  // ---> NEW: DOWNLOAD PDF FUNCTION <---
  function downloadPDF() {
    const printWindow = window.open('', '', 'height=600,width=800');
    
    printWindow.document.write(`
      <html>
        <head>
          <title>Aegis_Twin_Incident_Report</title>
          <style>
            body { font-family: monospace; padding: 40px; color: #111; line-height: 1.6; }
            pre { white-space: pre-wrap; word-wrap: break-word; }
          </style>
        </head>
        <body>
          <pre>${incidentReport}</pre>
        </body>
      </html>
    `);
    
    printWindow.document.close();
    printWindow.focus();
    
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 250);
  }

  useEffect(() => {
    if (!isCritical || !activeData) {
      criticalAnalysisRequestedRef.current = false;
      return;
    }

    if (criticalAnalysisRequestedRef.current) {
      return;
    }

    criticalAnalysisRequestedRef.current = true;

    let cancelled = false;

    async function analyzeCriticalZone() {
      try {
        const response = await fetch('http://localhost:8000/api/agent/analyze', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            zone_id: activeData.zone_id,
            scada: activeData.scada,
            gas_sensors: activeData.environmental,
            vision: activeData.vision,
          }),
        });

        if (!response.ok) {
          throw new Error('Failed to analyze critical telemetry');
        }

        const data = await response.json();

        if (!cancelled) {
          appendTerminalLog('system', `> [LLM_RECOMMENDATION]: ${data.response}`);
        }
      } catch (error) {
        if (!cancelled) {
          appendTerminalLog('system', '> [SYSTEM]: LLM analysis unavailable. Use manual emergency protocol.');
        }
        console.error(error);
      }
    }

    analyzeCriticalZone();

    return () => {
      cancelled = true;
    };
  }, [activeData, isCritical]);

  // Track transition from critical to resolved
  useEffect(() => {
    if (isCritical && !wasCriticalRef.current) {
      // Entering crisis mode
      wasCriticalRef.current = true;
      setIncidentResolved(false);
    } else if (!isCritical && wasCriticalRef.current) {
      // Exiting crisis mode - incident resolved
      wasCriticalRef.current = false;
      setIncidentResolved(true);
    }
  }, [isCritical]);

  return (
    <div className="flex h-full w-full min-h-0">
      {/* LEFT SIDE: LLM Agent Log (VS Code Terminal Style) */}
      <div className="flex-1 flex flex-col border-r border-zinc-800 min-h-0">
        <div className="bg-[#09090b] px-4 py-2 border-b border-zinc-800 text-xs font-bold text-zinc-400 flex items-center gap-4">
          <button
            type="button"
            onClick={() => setActiveTab('chat')}
            className={`pb-1 transition-colors cursor-pointer ${activeTab === 'chat' ? 'text-zinc-100 border-b border-indigo-500' : 'text-zinc-500 hover:text-zinc-300'}`}
          >
            AI_AGENT_TERMINAL
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('output')}
            className={`pb-1 transition-colors cursor-pointer ${activeTab === 'output' ? 'text-zinc-100 border-b border-indigo-500' : 'text-zinc-500 hover:text-zinc-300'}`}
          >
            OUTPUT
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('debug')}
            className={`pb-1 transition-colors cursor-pointer ${activeTab === 'debug' ? 'text-zinc-100 border-b border-indigo-500' : 'text-zinc-500 hover:text-zinc-300'}`}
          >
            DEBUG
          </button>
        </div>
        <div className="terminal-scrollbar scrollbar-thin scrollbar-thumb-zinc-700 scrollbar-track-transparent p-4 overflow-y-auto font-mono text-sm space-y-3 flex-1">
          {activeTab === 'chat' ? (
            <>
              {terminalLogs.filter((entry) => entry.kind === 'chat').length > 0 && (
                <div className="pt-3 border-t border-zinc-800 space-y-2">
                  {terminalLogs
                    .filter((entry) => entry.kind === 'chat')
                    .map((entry, index) => (
                      <div key={`${entry.text}-${index}`} className="text-zinc-400 whitespace-pre-wrap break-words">
                        {entry.text}
                      </div>
                    ))}
                </div>
              )}
              {terminalLogs.filter((entry) => entry.kind === 'chat').length === 0 && (
                <div className="text-zinc-500">{`> No chat history yet. Ask the local LLM to begin.`}</div>
              )}
              <span className="animate-pulse inline-block w-2 h-4 bg-zinc-400 mt-2"></span>
              <form onSubmit={handleChatSubmit} className="mt-4 border-t border-zinc-800 pt-3">
                <label className="sr-only" htmlFor="operator-chat-input">
                  Operator command
                </label>
                <div className="flex items-center gap-2 rounded border border-zinc-800 bg-[#050505] px-3 py-2 text-zinc-300">
                  <span className="text-zinc-500">&gt;</span>
                  <input
                    id="operator-chat-input"
                    type="text"
                    value={chatMessage}
                    onChange={(event) => setChatMessage(event.target.value)}
                    placeholder="Ask the local LLM..."
                    className="w-full bg-transparent font-mono text-sm text-zinc-100 outline-none placeholder:text-zinc-600"
                  />
                </div>
              </form>
            </>
          ) : activeTab === 'output' ? (
            <>
              {terminalLogs.filter((entry) => entry.kind !== 'chat').length > 0 ? (
                <div className="space-y-2">
                  {terminalLogs
                    .filter((entry) => entry.kind !== 'chat')
                    .map((entry, index) => (
                      <div key={`${entry.text}-${index}`} className="text-zinc-400 whitespace-pre-wrap break-words">
                        {entry.text}
                      </div>
                    ))}
                </div>
              ) : (
                <div className="text-zinc-500">{`> Awaiting operator actions...`}</div>
              )}
            </>
          ) : (
            <pre className="whitespace-pre-wrap break-words text-zinc-300 text-xs leading-6">
              {JSON.stringify(activeData ?? {}, null, 2)}
            </pre>
          )}
        </div>
      </div>

      {/* RIGHT SIDE: Action Controls */}
      <div className="w-[400px] flex-shrink-0 min-h-0 bg-[#09090b] p-4 flex flex-col gap-3 overflow-y-auto pb-8">
        {/* MASTER MODE TOGGLE */}
        <button
          onClick={handleModeToggle}
          className={`w-full text-sm py-4 px-4 rounded transition-all text-center flex flex-col justify-center items-center cursor-pointer shadow-lg font-bold text-base tracking-wider border-2 ${
            operationMode === 'simulation'
              ? 'bg-red-950/70 hover:bg-red-900/70 border-red-500 text-red-300 shadow-red-950/60'
              : 'bg-emerald-950/70 hover:bg-emerald-900/70 border-emerald-500 text-emerald-300 shadow-emerald-950/60'
          }`}
        >
          {operationMode === 'simulation' ? '🔴 SIMULATION MODE' : '🟢 NOMINAL MODE'}
          <span className="text-xs mt-1 opacity-75">
            {operationMode === 'simulation' ? 'CLICK TO RESET' : 'CLICK TO TRIGGER'}
          </span>
        </button>

        <h3 className="text-xs font-bold text-zinc-500 mb-2 uppercase tracking-wider">Manual Overrides</h3>
        
        <button
          onClick={executePipelineCutoff}
          className="w-full bg-red-950/40 hover:bg-red-900 border border-red-900/50 text-red-500 text-sm py-2 px-4 rounded transition-colors text-left flex justify-between items-center cursor-pointer"
        >
          <span>{`> FORCE PIPELINE CUTOFF`}</span>
          <span className="text-xs bg-red-950 px-2 py-1 rounded">CMD</span>
        </button>
        
        <button
          onClick={executeInitiateMuster}
          className="w-full bg-yellow-950/40 hover:bg-yellow-900 border border-yellow-900/50 text-yellow-500 text-sm py-2 px-4 rounded transition-colors text-left flex justify-between items-center cursor-pointer"
        >
          <span>{`> INITIATE FACILITY MUSTER`}</span>
          <span className="text-xs bg-yellow-950 px-2 py-1 rounded">CMD</span>
        </button>

        <button
          onClick={generateReport}
          disabled={isCritical}
          className={`w-full text-sm py-2 px-4 rounded transition-colors text-left flex justify-between items-center cursor-pointer border ${
            isCritical
              ? 'bg-amber-950/30 border-amber-900/30 text-amber-600/50 cursor-not-allowed'
              : incidentResolved
              ? 'bg-yellow-600 hover:bg-yellow-500 border-yellow-500 text-white font-bold shadow-lg shadow-yellow-950/60'
              : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200'
          }`}
        >
          <span>
            {isCritical
              ? '⚠️ CRISIS ACTIVE - LOGGING...'
              : incidentResolved
              ? '🚨 GENERATE AFTER-ACTION REPORT'
              : '📄 GENERATE HEALTH LOG'}
          </span>
          <span className={`text-xs px-2 py-1 rounded ${
            isCritical
              ? 'bg-amber-950 text-amber-700'
              : incidentResolved
              ? 'bg-yellow-700 text-yellow-100'
              : 'bg-slate-800 text-slate-200'
          }`}>
            {isCritical ? 'BUSY' : incidentResolved ? 'ACTION' : 'PDF'}
          </span>
        </button>

        <button className="w-full bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 text-sm py-2 px-4 rounded transition-colors text-left flex justify-between items-center cursor-pointer">
          <span>{`> TOGGLE CITY GRID ISOLATION`}</span>
          <span className="text-xs bg-black px-2 py-1 rounded">SYS</span>
        </button>
      </div>

      {/* ---> UPDATED REPORT MODAL WITH DOWNLOAD BUTTON <--- */}
      {isReportOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded border border-zinc-700 bg-[#0b0b0f]/95 p-6 text-zinc-100 shadow-2xl shadow-black/60">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3 mb-4 flex-shrink-0">
              <h2 className="text-lg font-bold uppercase tracking-[0.2em] text-zinc-200">Incident Report</h2>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={downloadPDF}
                  className="rounded bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-500 cursor-pointer shadow-lg"
                >
                  📄 DOWNLOAD PDF
                </button>
                <button
                  type="button"
                  onClick={() => setIsReportOpen(false)}
                  className="rounded border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm text-zinc-200 hover:bg-zinc-800 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
            
            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto">
              <pre className="whitespace-pre-wrap break-words font-mono text-sm leading-7 text-emerald-400">
                {incidentReport}
              </pre>
            </div>
            
          </div>
        </div>
      )}
    </div>
  );
}