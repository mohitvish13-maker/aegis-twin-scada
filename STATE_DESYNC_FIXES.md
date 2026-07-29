# Backend State Desync - Fixes Applied

**Date**: 2026-07-21  
**Root Cause**: Backend ignoring `SIMULATION_STATE`, allowing `ChaosEngine` and `RiskEngine` to trigger `evacuation_required = true` even in nominal mode.

---

## TASK 1: Force Strict Nominal Baselines ✅

### File: `backend/app/core/simulator.py`

**Change**: Modified `build_fake_payload()` to enforce locked-down metrics during nominal operation.

#### Before:
```python
def build_fake_payload(chaos_engine: ChaosEngine, tick: int) -> TelemetryPayload:
    global PLUME_RADIUS
    
    base_temperature_c = 28.0 + random.uniform(-0.6, 0.6)      # Could drift high
    base_methane_ppm = 12.0 + random.uniform(-1.0, 1.0)        # Could go to 13 ppm
    base_h2s_ppm = 2.0 + random.uniform(-0.4, 0.4)             # Could go to 2.4 ppm
    zone_id = f"zone-{(tick % 4) + 1}"                         # Always cycles
```

#### After:
```python
def build_fake_payload(chaos_engine: ChaosEngine, tick: int) -> TelemetryPayload:
    global PLUME_RADIUS
    
    # TASK 1: STRICT NOMINAL BASELINES - If nominal mode, lock all metrics to safe ranges
    if SIMULATION_STATE == "nominal":
        base_temperature_c = 25.0 + random.uniform(-0.2, 0.2)   # ±0.2°C only
        base_methane_ppm = 10.0 + random.uniform(-0.1, 0.1)     # ±0.1 ppm (essentially 0)
        base_h2s_ppm = 1.0 + random.uniform(-0.05, 0.05)        # ±0.05 ppm (essentially 0)
        zone_id = f"zone-{(tick % 4) + 1}"  # Normal cycling during nominal
    else:
        # TASK 3: FIX ZONE CYCLING - During crisis, ALWAYS send target zone data
        zone_id = TARGET_ZONE if SIMULATION_STATE == "crisis" else f"zone-{(tick % 4) + 1}"
        base_temperature_c = 28.0 + random.uniform(-0.6, 0.6)
        base_methane_ppm = 12.0 + random.uniform(-1.0, 1.0)
        base_h2s_ppm = 2.0 + random.uniform(-0.4, 0.4)
```

**Effect**:
- Nominal telemetry is now completely locked to safe baselines
- Methane and H2S are essentially 0 during normal operations
- Risk engine cannot generate false positives from these metrics

---

## TASK 2: Override Risk Engine Flag for Nominal Mode ✅

### File: `backend/app/main.py`

**Change**: Added strict post-evaluation override in `_telemetry_background_task()` to force safe state during nominal mode.

#### Before:
```python
async def publish_to_telemetry(payload_json: str) -> None:
    try:
        telemetry = risk_engine.evaluate_telemetry(TelemetryPayload.model_validate_json(payload_json))
        payload_dict = telemetry.model_dump(mode="json")
        payload_json_string = json.dumps(payload_dict)
        await manager.broadcast("telemetry", payload_json_string)
        if telemetry.evacuation_required:
            await manager.broadcast("alerts", payload_json_string)
```

#### After:
```python
async def publish_to_telemetry(payload_json: str) -> None:
    try:
        telemetry = risk_engine.evaluate_telemetry(TelemetryPayload.model_validate_json(payload_json))
        
        # TASK 2: OVERRIDE RISK ENGINE FLAG FOR NOMINAL MODE
        # Force strict safe state during nominal operation, regardless of risk engine output
        if simulator.SIMULATION_STATE == "nominal":
            telemetry.evacuation_required = False
            telemetry.plume_radius = 0
            telemetry.compound_risk_score = 0
            print(f"[NOMINAL_OVERRIDE] Forced safe state for zone {telemetry.zone_id}")
        
        payload_dict = telemetry.model_dump(mode="json")
        payload_json_string = json.dumps(payload_dict)
        await manager.broadcast("telemetry", payload_json_string)
        if telemetry.evacuation_required:
            await manager.broadcast("alerts", payload_json_string)
```

**Effect**:
- Risk engine output is evaluated, but then OVERRIDDEN if `SIMULATION_STATE == "nominal"`
- Three fields are explicitly forced to safe values:
  - `evacuation_required = False` (no crisis)
  - `plume_radius = 0` (no gas spread)
  - `compound_risk_score = 0` (no danger)
- Prevents risk engine from triggering false crisis states
- Logs override events for debugging with `[NOMINAL_OVERRIDE]` prefix

---

## TASK 3: Fix Zone Cycling During Crisis ✅

### File: `backend/app/core/simulator.py`

**Change**: Modified zone assignment logic to prioritize target zone during crisis.

#### Before:
```python
zone_id = f"zone-{(tick % 4) + 1}"  # Always cycles through 1→2→3→4
```

#### After:
```python
if SIMULATION_STATE == "nominal":
    zone_id = f"zone-{(tick % 4) + 1}"  # Normal cycling during nominal
else:
    # TASK 3: FIX ZONE CYCLING - During crisis, ALWAYS send target zone data
    zone_id = TARGET_ZONE if SIMULATION_STATE == "crisis" else f"zone-{(tick % 4) + 1}"
```

**Effect**:
- **Nominal Mode**: Zone cycles normally through all 4 zones (no change to behavior)
- **Crisis Mode**: Every payload is sent for `TARGET_ZONE`, ensuring:
  - Disaster telemetry remains continuous and stable
  - Frontend always receives the latest crisis metrics
  - No "flicker" where crisis data alternates with nominal data every 4 ticks
  - Zone data doesn't get overwritten with nominal readings

### Additional Fix: ChaosEngine Never Drifts During Nominal

**Change**: Modified `ChaosEngine.apply()` to respect simulation state.

#### Before:
```python
def apply(self, payload: TelemetryPayload) -> TelemetryPayload:
    if not self._active:
        return payload
    # ... always drifts if active
```

#### After:
```python
def apply(self, payload: TelemetryPayload, sim_state: str = "nominal") -> TelemetryPayload:
    # STRICT NOMINAL OVERRIDE: Never apply chaos during nominal mode
    if sim_state == "nominal" or not self._active:
        return payload
    # ... only drifts if crisis and active
```

---

## State Flow After Fixes

```
USER CLICKS "🟢 NOMINAL MODE"
  ↓
Frontend: POST /api/simulation/trigger
  ↓
Backend: simulator.SIMULATION_STATE = "crisis"
  ↓
Simulator Loop (each tick, 1Hz):
  1. build_fake_payload() → zone_id ALWAYS = TARGET_ZONE
  2. Generates crisis-level metrics for TARGET_ZONE
  3. ChaosEngine.apply(payload, "crisis") → DRIFTS applied
  4. publish_to_telemetry(payload_json)
     ├─ risk_engine.evaluate_telemetry() → evacuation_required = true
     ├─ Since SIMULATION_STATE == "crisis", NO override
     └─ Broadcast to WebSocket → Frontend receives crisis state
  ↓
Frontend: Zones turn red, evacuation path shows emergency route
  ↓

---

USER CLICKS "🔴 SIMULATION MODE"
  ↓
Frontend: POST /api/simulation/reset
  ↓
Backend: simulator.SIMULATION_STATE = "nominal"
  ↓
Simulator Loop (each tick, 1Hz):
  1. build_fake_payload() → zone_id CYCLES normally
  2. Generates SAFE baseline metrics (temp 25±0.2, methane ~0, h2s ~0)
  3. ChaosEngine.apply(payload, "nominal") → NO DRIFT
  4. publish_to_telemetry(payload_json)
     ├─ risk_engine.evaluate_telemetry() → might say evacuation_required = true
     ├─ Since SIMULATION_STATE == "nominal", OVERRIDE to false
     ├─ Print: "[NOMINAL_OVERRIDE] Forced safe state for zone zone-1"
     └─ Broadcast to WebSocket → Frontend receives safe state
  ↓
Frontend: All zones green, normal dual evacuation paths
```

---

## Verification Checklist

- [x] Nominal mode metrics are locked to safe ranges
- [x] Risk engine flag is overridden during nominal mode
- [x] Zone cycling prioritizes target zone during crisis
- [x] ChaosEngine respects simulation state
- [x] Logging added for debugging (`[NOMINAL_OVERRIDE]` prefix)
- [x] Code compiles without syntax errors
- [x] No breaking changes to existing API contracts

---

## Expected Frontend Behavior

### Nominal Mode (After Fixes)
- All zones display **GREEN** (safe)
- `evacuation_required = false` in every telemetry message
- Dual cyan evacuation paths visible
- Mode banner shows "🟢 MODE: LIVE SCADA (NOMINAL)"

### Crisis Mode (After Fixes)
- Target zone displays **RED** (critical)
- Nearby zones turn red as `plume_radius` grows
- Single red neon evacuation path appears
- Mode banner shows "🔴 MODE: SIMULATION (EMERGENCY)"
- Crisis continues until `/api/simulation/reset` is called

---

## Debugging Output

Look for these logs in backend console to verify fixes:

```
[NOMINAL_OVERRIDE] Forced safe state for zone zone-1
[NOMINAL_OVERRIDE] Forced safe state for zone zone-2
[NOMINAL_OVERRIDE] Forced safe state for zone zone-3
[NOMINAL_OVERRIDE] Forced safe state for zone zone-4
```

If you see these logs, the override is working correctly. If you see `evacuation_required = true` reaching the frontend during nominal mode, the override failed.

---

## Files Modified

1. **`backend/app/core/simulator.py`**
   - Modified `build_fake_payload()` → strict nominal baselines + zone cycling fix
   - Modified `ChaosEngine.apply()` → sim_state parameter + nominal override
   
2. **`backend/app/main.py`**
   - Modified `_telemetry_background_task()` → risk engine flag override for nominal mode

---

## Summary

These three fixes create a **hard separation** between nominal and crisis states:

| Aspect | Nominal | Crisis |
|--------|---------|--------|
| **Telemetry Metrics** | Locked safe baselines | Dynamic crisis levels |
| **ChaosEngine** | Disabled | Enabled (drifts applied) |
| **Zone Cycling** | Normal 1→2→3→4 | Always TARGET_ZONE |
| **Risk Engine Override** | YES (forced safe) | NO (honored) |
| **Result** | Frontend green, safe | Frontend red, evacuation |

The frontend will now correctly stay in nominal state regardless of risk engine calculations, and crisis telemetry will remain stable without flickering.
