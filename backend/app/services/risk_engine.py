from __future__ import annotations

from dataclasses import dataclass
from typing import Sequence
import sys
from pathlib import Path

import numpy as np
from sklearn.ensemble import IsolationForest

from app.core import simulator

REPO_ROOT = Path(__file__).resolve().parents[3]
if str(REPO_ROOT) not in sys.path:
	sys.path.insert(0, str(REPO_ROOT))

from shared.schemas.telemetry import ComplianceAlert, EnrichedRiskPayload, TelemetryPayload


@dataclass(frozen=True)
class PermitRiskRule:
	permit_name: str
	boost: float
	statute: str
	violation_details: str


class RiskEngine:
	def __init__(self) -> None:
		self.model = IsolationForest(
			n_estimators=100,
			contamination=0.08,
			random_state=42,
		)
		safe_baseline = np.array(
			[
				[145.0, 28.0, 12.0, 2.0, 63.0, 2.0],
				[147.0, 27.5, 11.5, 1.8, 60.0, 3.0],
				[143.0, 28.4, 12.6, 2.1, 66.0, 1.0],
				[146.0, 27.8, 11.9, 1.9, 64.0, 4.0],
				[144.5, 28.2, 12.2, 2.0, 62.0, 2.0],
			],
			dtype=float,
		)
		self.model.fit(safe_baseline)
		self._permit_rules: tuple[PermitRiskRule, ...] = (
			PermitRiskRule(
				permit_name="hot work",
				boost=42.0,
				statute="Indian Factories Act, 1948",
				violation_details="Hot Work active during anomalous conditions requires immediate permit review and isolation.",
			),
			PermitRiskRule(
				permit_name="confined space entry",
				boost=50.0,
				statute="Indian Factories Act, 1948",
				violation_details="Confined Space Entry active during anomalous conditions requires evacuation and atmospheric verification.",
			),
		)

	def evaluate_telemetry(self, telemetry: TelemetryPayload) -> EnrichedRiskPayload:
		incident_zone = telemetry.target_zone or "zone-3"
		crisis_active = simulator.SIMULATION_STATE == "crisis"
		features = np.array(
			[
				[
					telemetry.scada.pressure_psi,
					telemetry.scada.temperature_c,
					telemetry.environmental.gas_methane_ppm,
					telemetry.environmental.gas_h2s_ppm,
					telemetry.scada.valve_position_pct,
					float(telemetry.vision.workers_detected),
				],
			],
			dtype=float,
		)

		anomaly_prediction = int(self.model.predict(features)[0])
		normality_score = float(self.model.decision_function(features)[0])

		compound_risk_score = self._base_risk_from_model(anomaly_prediction, normality_score)
		metric_severity = self._metric_severity(telemetry)
		compound_risk_score += metric_severity
		permit_alert = self._permit_cross_reference(telemetry.active_permits)
		anomaly_detected = anomaly_prediction == -1 or normality_score < 0.0 or metric_severity >= 15.0

		if crisis_active and telemetry.zone_id == incident_zone:
			compound_risk_score = 95.0
			anomaly_detected = True

		if permit_alert is not None and anomaly_detected:
			compound_risk_score = min(100.0, compound_risk_score + permit_alert[0])

		evacuation_required = compound_risk_score > 80.0 or (crisis_active and telemetry.zone_id == incident_zone)

		compliance_alert = None
		if permit_alert is not None and anomaly_detected:
			_, statute, violation_details = permit_alert
			compliance_alert = ComplianceAlert(
				statute=statute,
				violation_details=violation_details,
			)

		payload_data = {
			**telemetry.model_dump(),
			"compound_risk_score": 95.0 if crisis_active and telemetry.zone_id == incident_zone else round(compound_risk_score, 2),
			"evacuation_required": True if crisis_active and telemetry.zone_id == incident_zone else evacuation_required,
			"compliance_alert": compliance_alert,
			"disrupted_nodes": self._derive_disrupted_nodes(compound_risk_score),
		}
		return EnrichedRiskPayload.model_validate(payload_data)

	def _base_risk_from_model(self, anomaly_prediction: int, normality_score: float) -> float:
		risk = max(0.0, (0.35 - normality_score) * 120.0)
		if anomaly_prediction == -1:
			risk += 30.0
		return min(100.0, risk)

	def _metric_severity(self, telemetry: TelemetryPayload) -> float:
		severity = 0.0
		severity += max(0.0, telemetry.scada.temperature_c - 35.0) * 2.2
		severity += max(0.0, telemetry.environmental.gas_methane_ppm - 15.0) * 1.1
		severity += max(0.0, telemetry.environmental.gas_h2s_ppm - 5.0) * 1.6
		severity += max(0.0, float(telemetry.vision.workers_detected) - 3.0) * 4.0
		if telemetry.scada.pressure_psi > 170.0:
			severity += (telemetry.scada.pressure_psi - 170.0) * 0.7
		if telemetry.scada.pressure_psi < 120.0:
			severity += (120.0 - telemetry.scada.pressure_psi) * 0.7
		if telemetry.scada.valve_position_pct < 20.0 or telemetry.scada.valve_position_pct > 85.0:
			severity += 10.0
		return min(40.0, severity)

	def _permit_cross_reference(self, active_permits: Sequence[str]) -> tuple[float, str, str] | None:
		normalized_permits = {permit.strip().lower() for permit in active_permits}
		for rule in self._permit_rules:
			if rule.permit_name in normalized_permits:
				return (rule.boost, rule.statute, rule.violation_details)
		return None

	def _derive_disrupted_nodes(self, compound_risk_score: float) -> list[str]:
		if compound_risk_score <= 50.0:
			return []
		if compound_risk_score <= 80.0:
			return ["ventilation_stack"]
		return ["ventilation_stack", "egress_route_a"]