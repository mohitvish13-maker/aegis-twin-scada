import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app.core import simulator
from app.services.risk_engine import RiskEngine
from shared.schemas.telemetry import (
    EnvironmentalMetrics,
    PpeViolations,
    ScadaMetrics,
    TelemetryPayload,
    VisionMetrics,
    WorkerCoordinate,
)


class SimulationStateTests(unittest.TestCase):
    def setUp(self) -> None:
        simulator.SIMULATION_STATE = "nominal"
        simulator.INCIDENT_TYPE = "GAS_LEAK"
        simulator.TARGET_ZONE = "zone-3"
        simulator.PLUME_RADIUS = 0

    def test_nominal_reset_does_not_force_crisis_for_target_zone(self) -> None:
        risk_engine = RiskEngine()
        payload = TelemetryPayload(
            timestamp="2026-07-21T00:00:00Z",
            zone_id="zone-3",
            target_zone="zone-3",
            incident_type="GAS_LEAK",
            scada=ScadaMetrics(
                tag_id="SCADA-001",
                pressure_psi=140.0,
                temperature_c=30.0,
                valve_position_pct=60.0,
            ),
            environmental=EnvironmentalMetrics(gas_methane_ppm=14.0, gas_h2s_ppm=2.0),
            vision=VisionMetrics(
                camera_id="cam-1",
                workers_detected=2,
                ppe_violations=PpeViolations(hard_hats_missing=0, harness_missing=0),
            ),
            worker_coordinates=[WorkerCoordinate(worker_id="worker-1", position=[12.0, 4.0, 1.0])],
        )

        result = risk_engine.evaluate_telemetry(payload)

        self.assertFalse(result.evacuation_required)
        self.assertLess(result.compound_risk_score, 80.0)

    def test_crisis_payload_uses_target_zone_and_distance_decay(self) -> None:
        simulator.SIMULATION_STATE = "crisis"
        simulator.INCIDENT_TYPE = "GAS_LEAK"
        simulator.TARGET_ZONE = "zone-3"
        simulator.PLUME_RADIUS = 10

        target_payload = simulator.build_fake_payload(simulator.ChaosEngine(), 1, zone_id="zone-3")
        self.assertEqual(target_payload.environmental.gas_methane_ppm, 140.0)
        self.assertEqual(target_payload.environmental.gas_h2s_ppm, 22.0)

        safe_payload = simulator.build_fake_payload(simulator.ChaosEngine(), 1, zone_id="zone-1")
        self.assertEqual(safe_payload.environmental.gas_methane_ppm, 10.0)
        self.assertEqual(safe_payload.environmental.gas_h2s_ppm, 1.0)


if __name__ == "__main__":
    unittest.main()
