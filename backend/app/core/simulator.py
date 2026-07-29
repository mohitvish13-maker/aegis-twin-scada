from __future__ import annotations

import asyncio
import math
import random
import sys
from collections.abc import Awaitable, Callable
from datetime import datetime, timezone
from pathlib import Path


REPO_ROOT = Path(__file__).resolve().parents[3]
if str(REPO_ROOT) not in sys.path:
	sys.path.insert(0, str(REPO_ROOT))

from shared.schemas.telemetry import (  # noqa: E402
	EnvironmentalMetrics,
	PpeViolations,
	ScadaMetrics,
	TelemetryPayload,
	VisionMetrics,
	WorkerAssignment,
	WorkerCoordinate,
)


PayloadPublisher = Callable[[str], Awaitable[None]]
SIMULATION_STATE = "nominal"
INCIDENT_TYPE = "GAS_LEAK"
TARGET_ZONE = "zone-3"
PLUME_RADIUS = 0
ZONE_COORDINATES = {
	"zone-1": (10.0, 0.0, -15.0),
	"zone-2": (-12.0, 0.0, -8.0),
	"zone-3": (8.0, 0.0, 12.0),
	"zone-4": (-5.0, 0.0, 15.0),
}


class ChaosEngine:
	def __init__(self) -> None:
		self._active = False
		self._drift_step = 0

	def trigger_anomaly(self) -> None:
		self._active = True

	def apply(self, payload: TelemetryPayload, sim_state: str = "nominal") -> TelemetryPayload:
		# STRICT NOMINAL OVERRIDE: Never apply chaos during nominal mode
		if sim_state == "nominal" or not self._active:
			return payload

		self._drift_step += 1
		drift_scale = min(self._drift_step * 0.12, 1.5)

		payload.scada.temperature_c += 0.25 * drift_scale
		payload.environmental.gas_methane_ppm += 8.0 * drift_scale
		return payload


def build_fake_payload(chaos_engine: ChaosEngine, tick: int, zone_id: str | None = None) -> TelemetryPayload:
	global PLUME_RADIUS

	# TASK 1: STRICT NOMINAL BASELINES - If nominal mode, lock all metrics to safe ranges
	if SIMULATION_STATE == "nominal":
		base_temperature_c = 25.0 + random.uniform(-0.2, 0.2)  # Tight range
		base_methane_ppm = 10.0 + random.uniform(-0.1, 0.1)     # ~0 ppm
		base_h2s_ppm = 1.0 + random.uniform(-0.05, 0.05)        # ~0 ppm
		zone_id = zone_id or f"zone-{(tick % 4) + 1}"  # Normal cycling during nominal
	else:
		# TASK 3: FIX ZONE CYCLING - During crisis, ALWAYS send target zone data
		zone_id = zone_id or (TARGET_ZONE if SIMULATION_STATE == "crisis" else f"zone-{(tick % 4) + 1}")
		base_temperature_c = 28.0 + random.uniform(-0.6, 0.6)
		base_methane_ppm = 12.0 + random.uniform(-1.0, 1.0)
		base_h2s_ppm = 2.0 + random.uniform(-0.4, 0.4)

	incident_type = INCIDENT_TYPE.upper()
	is_target_zone = SIMULATION_STATE == "crisis" and zone_id == TARGET_ZONE
	plume_radius = PLUME_RADIUS if incident_type == "GAS_LEAK" and SIMULATION_STATE == "crisis" else 0
	base_methane_ppm = max(0.0, base_methane_ppm)
	base_h2s_ppm = max(0.0, base_h2s_ppm)
	aqi_level = int(round((base_methane_ppm * 2.0) + (base_h2s_ppm * 8.0)))
	structural_collapse = False
	compound_risk_score = 0.0
	evacuation_required = False

	if SIMULATION_STATE == "nominal":
		compound_risk_score = round(18.5 + random.uniform(-3.0, 3.0), 1)
		vacuation_required = False
	elif is_target_zone:
		if incident_type == "EXPLOSION":
			base_temperature_c = 190.0 + random.uniform(0.0, 18.0)
			base_methane_ppm = 8.0 + random.uniform(0.0, 2.0)
			base_h2s_ppm = 3.0 + random.uniform(0.0, 1.0)
			structural_collapse = True
		elif incident_type == "ELECTRICAL_FIRE":
			base_temperature_c = 155.0 + random.uniform(0.0, 14.0)
			base_methane_ppm = 14.0 + random.uniform(0.0, 4.0)
			base_h2s_ppm = 3.0 + random.uniform(0.0, 1.0)
		elif incident_type == "GAS_LEAK":
			base_temperature_c = 126.0 + random.uniform(0.0, 6.0)
			base_methane_ppm = 140.0
			base_h2s_ppm = 22.0
		compound_risk_score = 95.0 if is_target_zone else compound_risk_score
		vacuation_required = True if is_target_zone else evacuation_required
		aqi_level = int(round((base_methane_ppm * 2.0) + (base_h2s_ppm * 8.0)))
	elif incident_type == "GAS_LEAK" and SIMULATION_STATE == "crisis" and plume_radius > 0:
		zone_position = ZONE_COORDINATES.get(zone_id, (0.0, 0.0, 0.0))
		target_position = ZONE_COORDINATES.get(TARGET_ZONE, (0.0, 0.0, 0.0))
		distance = math.sqrt(
			((zone_position[0] - target_position[0]) ** 2) +
			((zone_position[2] - target_position[2]) ** 2)
		)
		if distance <= plume_radius:
			decay = max(0.0, 1.0 - (distance / max(plume_radius, 1.0)))
			base_methane_ppm = 10.0 + (130.0 * decay)
			base_h2s_ppm = 1.0 + (21.0 * decay)
			compound_risk_score = round(95.0 * (1.0 - (distance / max(plume_radius, 1.0))), 1)
			vacuation_required = compound_risk_score > 80.0
		else:
			base_methane_ppm = 10.0
			base_h2s_ppm = 1.0
			compound_risk_score = round(18.5 + random.uniform(-2.0, 2.0), 1)
			vacuation_required = False

	payload = TelemetryPayload(
		timestamp=datetime.now(timezone.utc),
		zone_id=zone_id,
		scada=ScadaMetrics(
			tag_id=f"SCADA-{tick % 5:03d}",
			pressure_psi=320.0 + random.uniform(0.0, 25.0) if zone_id == "zone-3" else 145.0 + random.uniform(-4.0, 4.0),
			temperature_c=base_temperature_c,
			valve_position_pct=max(0.0, min(100.0, 63.0 + random.uniform(-8.0, 8.0))),
		),
		environmental=EnvironmentalMetrics(
			gas_methane_ppm=max(0.0, base_methane_ppm),
			gas_h2s_ppm=max(0.0, base_h2s_ppm),
		),
		vision=VisionMetrics(
			camera_id=f"cam-{(tick % 3) + 1}",
			workers_detected=random.randint(0, 6),
			ppe_violations=PpeViolations(
				hard_hats_missing=random.randint(0, 2),
				harness_missing=random.randint(0, 1),
			),
		),
		worker_coordinates=[
			WorkerCoordinate(
				worker_id=f"worker-{index + 1}",
				position=[
					round(12.0 + index * 1.5 + random.uniform(-0.2, 0.2), 3),
					round(4.0 + random.uniform(-0.4, 0.4), 3),
					round(1.0 + random.uniform(-0.1, 0.1), 3),
				],
			)
			for index in range(3)
		],
		workers=[
			WorkerAssignment(id="w1", location="INT_CENTER")
		] if is_target_zone else [],
		plume_radius=plume_radius,
		AQI_level=aqi_level,
		structural_collapse=structural_collapse,
		target_zone=TARGET_ZONE,
		incident_type=incident_type,
		active_permits=["hot_work" if tick % 6 == 0 else "confined_space"],
		compound_risk_score=compound_risk_score,
		evacuation_required=evacuation_required,
	)

	return chaos_engine.apply(payload, SIMULATION_STATE)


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
				PLUME_RADIUS = min(PLUME_RADIUS + 4, 28)
			else:
				PLUME_RADIUS = 0
		except Exception as error:
			print(f"CRITICAL WS ERROR: {error}")
		finally:
			await asyncio.sleep(1)


async def _print_payload(payload_json: str) -> None:
	print(payload_json)


def main() -> None:
	asyncio.run(stream_telemetry())


if __name__ == "__main__":
	main()
