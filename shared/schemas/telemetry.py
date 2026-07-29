from pydantic import BaseModel, Field
from typing import List, Dict, Optional
from datetime import datetime

class ScadaMetrics(BaseModel):
    tag_id: str
    pressure_psi: float
    temperature_c: float
    valve_position_pct: float = Field(..., ge=0.0, le=100.0)

class EnvironmentalMetrics(BaseModel):
    gas_methane_ppm: float = Field(..., ge=0.0)
    gas_h2s_ppm: float = Field(..., ge=0.0)

class PpeViolations(BaseModel):
    hard_hats_missing: int = Field(default=0, ge=0)
    harness_missing: int = Field(default=0, ge=0)

class VisionMetrics(BaseModel):
    camera_id: str
    workers_detected: int = Field(default=0, ge=0)
    ppe_violations: PpeViolations

class WorkerCoordinate(BaseModel):
    worker_id: str
    position: List[float] = Field(..., min_length=3, max_length=3)


class WorkerAssignment(BaseModel):
    id: str
    location: str

class ComplianceAlert(BaseModel):
    statute: str
    violation_details: str

class TelemetryPayload(BaseModel):
    """Inbound contract: Sent by Simulator -> Received by FastAPI"""
    timestamp: datetime
    zone_id: str
    target_zone: str = Field(default="zone-3")
    incident_type: str = Field(default="GAS_LEAK")
    scada: ScadaMetrics
    environmental: EnvironmentalMetrics
    vision: VisionMetrics
    worker_coordinates: List[WorkerCoordinate]
    workers: List[WorkerAssignment] = Field(default_factory=list)
    plume_radius: int = Field(default=0, ge=0)
    AQI_level: int = Field(default=0, ge=0)
    structural_collapse: bool = Field(default=False)
    active_permits: List[str] = Field(default_factory=list)
    compound_risk_score: float = Field(default=0.0, ge=0.0, le=100.0)
    evacuation_required: bool = False

class EnrichedRiskPayload(TelemetryPayload):
    """Outbound contract: Sent by FastAPI WebSocket -> Received by React Frontend"""
    compound_risk_score: float = Field(..., ge=0.0, le=100.0)
    evacuation_required: bool
    compliance_alert: Optional[ComplianceAlert] = None
    disrupted_nodes: List[str] = Field(default_factory=list)