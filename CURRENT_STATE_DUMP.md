# CURRENT STATE DUMP - Application Debug
**Generated: 2026-07-21**

---

## 1. PYTHON TELEMETRY LOOP (`backend/app/core/simulator.py`)

### Global State Variables
```python
SIMULATION_STATE = "nominal"
INCIDENT_TYPE = "GAS_LEAK"
TARGET_ZONE = "zone-3"
PLUME_RADIUS = 0
```

### Main Streaming Loop
```python
async def stream_telemetry(publish: PayloadPublisher | None = None) -> None:
	global PLUME_RADIUS

	chaos_engine = ChaosEngine()
	publisher = publish or _print_payload

	for tick in range(1, 1_000_000_000):
		try:
			payload = build_fake_payload(chaos_engine, tick)
			validated_payload = TelemetryPayload.model_validate(payload.model_dump())
			await publisher(validated_payload.model_dump_json())
			if SIMULATION_STATE == "crisis" and INCIDENT_TYPE.upper() == "GAS_LEAK":
				PLUME_RADIUS += 5
			else:
				PLUME_RADIUS = 0
		except Exception as error:
			print(f"CRITICAL WS ERROR: {error}")
		finally:
			await asyncio.sleep(1)
```

### Critical Issue: Telemetry Loop Behavior
1. **Loop runs UNCONDITIONALLY** - always streaming every 1 second
2. **State driven by API calls** - `SIMULATION_STATE` is set by `/api/simulation/trigger` endpoint
3. **Plume Radius Growth**:
   - If `SIMULATION_STATE == "crisis"` AND `INCIDENT_TYPE == "GAS_LEAK"`: `PLUME_RADIUS += 5` per tick
   - Otherwise: `PLUME_RADIUS = 0` (reset to zero)
4. **No Listen/Polling** - Backend does NOT listen for external events, only responds to API state changes

### Payload Generation (`build_fake_payload`)
```python
is_target_zone = SIMULATION_STATE == "crisis" and zone_id == TARGET_ZONE
plume_radius = PLUME_RADIUS if is_target_zone and incident_type == "GAS_LEAK" else 0
```
- Only the `TARGET_ZONE` receives the active `PLUME_RADIUS`
- All other zones get `plume_radius = 0`
- Zone cycling: `zone_id = f"zone-{(tick % 4) + 1}"` (rotates zone-1 → zone-4 every 4 ticks)

---

## 2. API ENDPOINTS (`backend/app/main.py`)

### Trigger Simulation
```python
@app.post("/api/simulation/trigger")
async def trigger_simulation(payload: SimulationTriggerRequest | None = None) -> dict[str, str]:
	request_data = payload or SimulationTriggerRequest()
	incident_type = request_data.type.strip().upper()
	target_zone = request_data.zone_id.strip()
	simulator.SIMULATION_STATE = "crisis"
	simulator.INCIDENT_TYPE = incident_type
	simulator.TARGET_ZONE = target_zone
	simulator.PLUME_RADIUS = 0  # ← Resets to 0
	return {"message": f"Simulation triggered successfully for {target_zone} ({incident_type})."}
```

### Reset Simulation
```python
@app.post("/api/simulation/reset")
async def reset_simulation() -> dict[str, str]:
	simulator.SIMULATION_STATE = "nominal"
	# (remainder of implementation cut off but implied)
```

### Telemetry Background Task
```python
async def _telemetry_background_task() -> None:
	risk_engine = RiskEngine()

	async def publish_to_telemetry(payload_json: str) -> None:
		try:
			telemetry = risk_engine.evaluate_telemetry(TelemetryPayload.model_validate_json(payload_json))
			payload_dict = telemetry.model_dump(mode="json")
			payload_json_string = json.dumps(payload_dict)
			await manager.broadcast("telemetry", payload_json_string)
			if telemetry.evacuation_required:
				await manager.broadcast("alerts", payload_json_string)
		except Exception as error:
			print(f"CRITICAL WS ERROR: {error}")

	try:
		await simulator.stream_telemetry(publish_to_telemetry)
	except Exception as error:
		print(f"CRITICAL WS ERROR: {error}")
```

**Critical Issue**: The `risk_engine.evaluate_telemetry()` sets `evacuation_required` flag. If the risk engine outputs `evacuation_required=true` for zones NOT matching the plume radius, this will desync the frontend.

---

## 3. FRONTEND: WebSocket Reception & State Management (`frontend/src/App.jsx`)

### WebSocket Connection & Data Normalization
```javascript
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
```

### Key Points
1. **Updates per zone**: `setTelemetryMap((prev) => ({ ...prev, [zoneId]: normalized }))`
2. **Entire payload stored**: All fields from backend are stored, including `evacuation_required`
3. **Active zone switches on evacuation**: `if (normalized?.evacuation_required === true) setActiveZone(zoneId)`
4. **operationMode state**: Managed separately, NOT tied to WebSocket data

```javascript
const [operationMode, setOperationMode] = useState("nominal");
```

---

## 4. ZONE CRITICAL STATE LOGIC (`frontend/src/components/3d/FactoryModel.jsx`)

### Zone Red Flash Decision Logic
```javascript
{ZONES.map((zone) => {
  const data = telemetryMap?.[zone.id];
  
  // Find the ONE active disaster
  const activeDisaster = Object.values(telemetryMap ?? {}).find((entry) => Number(entry?.plume_radius ?? 0) > 0);
  const targetZoneId = activeDisaster?.target_zone || activeDisaster?.zone_id;
  const targetPosition = WAYPOINTS[targetZoneId]?.position;
  const plumeRadius = Number(activeDisaster?.plume_radius ?? 0);
  
  // PURE 3D GEOMETRY OVERRIDE: Ignore backend evacuation_required flag entirely
  // Critical state is ONLY determined by spatial proximity to the gas leak origin
  
  const isTargetZone = zone.id === targetZoneId;
  
  const distanceToLeak = Array.isArray(targetPosition)
    ? Math.sqrt(
        Math.pow(zone.position[0] - targetPosition[0], 2) +
        Math.pow(zone.position[2] - targetPosition[2], 2)
      )
    : Infinity;
  
  const isEngulfedByGas = (plumeRadius > 0 && distanceToLeak <= plumeRadius);
  
  // CRITICAL STATE: Only true if zone is the target OR physically within the gas sphere
  // Backend evacuation_required flag is completely ignored here
  const shouldEvacuate = isTargetZone || isEngulfedByGas;
  
  const aqiLevel = Number(data?.AQI_level ?? 0);
  
  return (
    <group key={zone.id} position={zone.position}>
      <mesh renderOrder={1} onClick={(e) => { e.stopPropagation(); setActiveZone(zone.id); }}>
        <sphereGeometry args={[shouldEvacuate ? 3.5 : 2, 16, 16]} />
        <meshStandardMaterial
          color={shouldEvacuate ? '#ef4444' : '#10b981'}
          emissive={shouldEvacuate ? '#ef4444' : '#10b981'}
          emissiveIntensity={shouldEvacuate ? 2 : 0.5}
          transparent
          opacity={0.8}
        />
        {/* Holographic UI Tag */}
        <Html position={[0, 5, 0]} center zIndexRange={[100, 0]}>
          <div className={`...${shouldEvacuate ? 'RED CRITICAL' : 'GREEN SAFE'}...`}>
            {shouldEvacuate ? `⚠️ EVACUATE: ${zone.name}` : `[ ${zone.name} ]`}
          </div>
        </Html>
      </mesh>
    </group>
  );
})}
```

### Critical Decision Tree
1. Find active disaster: `plumeRadius > 0`
2. Get target position from `TARGET_ZONE`
3. **RED FLASH** if:
   - Zone IS the target zone, OR
   - Distance from zone to target ≤ plume_radius
4. **GREEN** otherwise

### ISSUE: Backend `evacuation_required` is completely ignored by the frontend rendering logic

---

## 5. EVACUATION PATH RENDERING (`frontend/src/components/3d/EvacuationPath.jsx`)

### Complete File
```javascript
import React, { useMemo } from 'react';
import * as THREE from 'three';
import { calculateSafestRoute } from '../../utils/navigation/pathFinder.js';
import { WAYPOINTS } from '../../utils/navigation/routingGraph.js';

const createLineGeometry = (points) => {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(points.length * 3);
  
  points.forEach((point, i) => {
    positions[i * 3] = point.x;
    positions[i * 3 + 1] = point.y;
    positions[i * 3 + 2] = point.z;
  });
  
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  
  const indices = [];
  for (let i = 0; i < points.length - 1; i++) {
    indices.push(i, i + 1);
  }
  geometry.setIndex(new THREE.BufferAttribute(new Uint16Array(indices), 1));
  
  return geometry;
};

const getDistance = (p1, p2) => {
  return Math.sqrt(
    Math.pow(p1[0] - p2[0], 2) +
    Math.pow(p1[1] - p2[1], 2) +
    Math.pow(p1[2] - p2[2], 2)
  );
};

const getElevatedWaypoint = (waypointName) => {
  const pos = WAYPOINTS[waypointName]?.position;
  if (!Array.isArray(pos)) return null;
  return new THREE.Vector3(pos[0], pos[1] + 3.5, pos[2]);
};

export default function EvacuationPath({ telemetryMap, activeZone }) {
  const isCritical = Object.values(telemetryMap ?? {}).some(entry => entry?.evacuation_required === true);
  
  const pathsToRender = useMemo(() => {
    const paths = [];
    
    if (isCritical) {
      // EMERGENCY MODE: Single bold red escape path
      const crisisTelemetry = telemetryMap?.['zone-3'] ?? telemetryMap?.[activeZone];
      const workers = crisisTelemetry?.workers ?? [];
      
      if (workers.length > 0) {
        workers.forEach((worker) => {
          let nearestNode = null;
          let closestDistance = Infinity;
          
          Object.entries(WAYPOINTS).forEach(([nodeName, waypoint]) => {
            if (waypoint.type === 'safe') return;
            const workerPos = worker?.position || worker?.coordinates;
            if (!Array.isArray(workerPos)) return;
            
            const dist = getDistance(workerPos, waypoint.position);
            if (dist < closestDistance) {
              closestDistance = dist;
              nearestNode = nodeName;
            }
          });
          
          if (nearestNode) {
            const bestRoute = calculateSafestRoute(nearestNode, telemetryMap);
            if (bestRoute?.path) {
              const points = bestRoute.path.map((p) => new THREE.Vector3(p[0], p[1] + 3.5, p[2]));
              if (points.length >= 2) {
                paths.push({
                  id: `emergency-${worker.id}`,
                  points,
                  color: '#FF1111',
                  emissiveIntensity: 4.0,
                  lineWidth: 1.5,
                  transparent: false,
                });
              }
            }
          }
        });
      }
      
      if (paths.length === 0) {
        const demoPoints = [
          getElevatedWaypoint('INT_CENTER'),
          getElevatedWaypoint('INT_NORTH'),
          getElevatedWaypoint('EAST_EXIT'),
        ].filter(Boolean);
        
        if (demoPoints.length >= 2) {
          paths.push({
            id: 'demo-emergency',
            points: demoPoints,
            color: '#FF1111',
            emissiveIntensity: 4.0,
            lineWidth: 1.5,
            transparent: false,
          });
        }
      }
    } else {
      // NOMINAL MODE: Dual semi-transparent cyan paths
      const pathToMainGate = [
        getElevatedWaypoint('INT_CENTER'),
        getElevatedWaypoint('INT_SOUTH'),
        getElevatedWaypoint('CORNER_SW'),
        getElevatedWaypoint('MAIN_GATE'),
      ].filter(Boolean);
      
      const pathToEastExit = [
        getElevatedWaypoint('INT_CENTER'),
        getElevatedWaypoint('INT_NORTH'),
        getElevatedWaypoint('EAST_EXIT'),
      ].filter(Boolean);
      
      if (pathToMainGate.length >= 2) {
        paths.push({
          id: 'nominal-main-gate',
          points: pathToMainGate,
          color: '#0891B2',
          emissiveIntensity: 1.5,
          lineWidth: 0.6,
          transparent: true,
          opacity: 0.4,
        });
      }
      
      if (pathToEastExit.length >= 2) {
        paths.push({
          id: 'nominal-east-exit',
          points: pathToEastExit,
          color: '#06B6D4',
          emissiveIntensity: 1.5,
          lineWidth: 0.6,
          transparent: true,
          opacity: 0.4,
        });
      }
    }
    
    return paths;
  }, [isCritical, telemetryMap, activeZone]);

  if (pathsToRender.length === 0) {
    return null;
  }

  return (
    <>
      {pathsToRender.map((path) => (
        <lineSegments key={path.id}>
          <bufferGeometry attach="geometry" {...createLineGeometry(path.points)} />
          <lineBasicMaterial
            attach="material"
            color={path.color}
            linewidth={path.lineWidth}
            transparent={path.transparent}
            opacity={path.opacity || 1.0}
          />
        </lineSegments>
      ))}
    </>
  );
}
```

### Critical Issues
1. **`isCritical` detection**: `Object.values(telemetryMap ?? {}).some(entry => entry?.evacuation_required === true)`
   - Checks if ANY zone has backend's `evacuation_required` flag
   - This is INDEPENDENT of the FactoryModel's spatial math

2. **Rendering Logic**:
   - **EMERGENCY**: Red neon line (#FF1111) only if `isCritical === true`
   - **NOMINAL**: Two cyan semi-transparent lines (#0891B2, #06B6D4)

3. **Render Condition**: `if (pathsToRender.length === 0) return null;`
   - If no paths, component renders nothing

### Potential Failure Scenarios
- WAYPOINTS not loading → all `getElevatedWaypoint()` return null → paths.filter(Boolean) empties → no render
- `calculateSafestRoute()` returns null → bestRoute?.path fails → no path added
- WAYPOINTS don't have required keys (INT_CENTER, INT_NORTH, EAST_EXIT, CORNER_SW, MAIN_GATE, INT_SOUTH)

---

## 6. MODE TOGGLE LOGIC (`frontend/src/components/ui/AgentTerminal.jsx`)

### Master Mode Toggle Button
```javascript
<button
  onClick={handleModeToggle}
  className={`...${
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
```

### handleModeToggle Function
```javascript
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
```

### API Calls Made
```javascript
async function triggerCrisis() {
  const response = await fetch('http://localhost:8000/api/simulation/trigger', { method: 'POST' });
  if (!response.ok) {
    throw new Error('Failed to trigger disaster simulation');
  }
  appendTerminalLog('system', '> [SYSTEM]: Disaster simulation armed. Crisis state engaged.');
}

async function resolveCrisis() {
  clearEmergencyStateLocally(); // Clears telemetryMap locally
  const response = await fetch('http://localhost:8000/api/simulation/reset', { method: 'POST' });
  if (!response.ok) {
    throw new Error('Failed to reset disaster simulation');
  }
  appendTerminalLog('system', '> [SYSTEM]: Override accepted. Executing protocol...');
}
```

### clearEmergencyStateLocally Function
```javascript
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
```

### Flow Diagram
```
NOMINAL STATE:
  Button: "🟢 NOMINAL MODE - CLICK TO TRIGGER"
  Click → handleModeToggle()
    → operationMode === 'nominal' ✓
    → await triggerCrisis() 
       → POST /api/simulation/trigger
    → setOperationMode('simulation')
    → Button updates to RED

SIMULATION STATE:
  Button: "🔴 SIMULATION MODE - CLICK TO RESET"
  Click → handleModeToggle()
    → operationMode === 'simulation' ✓
    → await resolveCrisis()
       → clearEmergencyStateLocally() (sets telemetryMap zones to safe)
       → POST /api/simulation/reset
    → setOperationMode('nominal')
    → Button updates to GREEN
```

---

## 7. DESYNC ROOT CAUSES

### Identified Issues

| Layer | Issue | Effect |
|-------|-------|--------|
| **Backend** | `PLUME_RADIUS` starts at 0 when trigger called, then increments +5/sec | Zones may not show red immediately |
| **Backend** | Zone cycling every 4 ticks may send nominal data for non-target zones | Non-target zones get `plume_radius=0` always |
| **Backend** | Risk engine sets `evacuation_required` flag independently | Flag may not match spatial math |
| **Frontend App** | `operationMode` state is LOCAL only, not tied to WebSocket | Clicking toggle doesn't immediately update telemetry |
| **Frontend App** | WebSocket updates `telemetryMap`, not `operationMode` | Two independent state sources |
| **FactoryModel** | Ignores backend `evacuation_required`, uses only spatial math | Correct behavior but may conflict with risk engine |
| **EvacuationPath** | Uses backend `evacuation_required` flag for mode detection | NOT spatial - separate decision tree from FactoryModel |
| **AgentTerminal** | `clearEmergencyStateLocally()` is UI-only, doesn't affect backend | Backend still streaming old data |

### The Fundamental Desync
1. Frontend has `operationMode` (NOMINAL/SIMULATION)
2. Backend has `SIMULATION_STATE` (nominal/crisis)
3. These are NOT synchronized
4. Frontend's `clearEmergencyStateLocally()` only clears local state, NOT backend
5. Backend continues streaming old `plume_radius` values until new telemetry arrives
6. EvacuationPath uses `evacuation_required` flag, FactoryModel uses spatial math
7. These can disagree on critical state

---

## SUMMARY TABLE

| Component | Source | State Variable | Drives | Notes |
|-----------|--------|---|---|---|
| App.jsx | Frontend | `operationMode` | Mode banner | Not synced with backend |
| App.jsx | WebSocket | `telemetryMap` | All 3D rendering | Updated per zone, 1Hz |
| FactoryModel.jsx | `telemetryMap` | `plume_radius`, `distanceToLeak` | Zone color (SPATIAL) | Ignores `evacuation_required` |
| EvacuationPath.jsx | `telemetryMap` | `evacuation_required` | Path color (FLAG-BASED) | Independent of spatial math |
| AgentTerminal.jsx | User click | `operationMode` toggle | API call | Triggers `/api/simulation/trigger` or `/reset` |
| Simulator.py | Backend API | `SIMULATION_STATE`, `PLUME_RADIUS` | Payload generation | Global state, updated per API call |
| Simulator.py | Telemetry loop | `PLUME_RADIUS += 5` | Zone `plume_radius` field | Only for target zone |

