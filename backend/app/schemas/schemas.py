from datetime import date, datetime
from typing import Optional
from pydantic import BaseModel, EmailStr, Field

class LoginRequest(BaseModel):
    email: EmailStr
    password: str

class PasswordResetRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8)

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    full_name: str

class UserCreate(BaseModel):
    full_name: str
    email: EmailStr
    password: str = Field(min_length=8)
    role: str = "TECHNICIAN"
    department: Optional[str] = None

class UserOut(BaseModel):
    id: int
    full_name: str
    email: str
    role: str
    department: Optional[str] = None
    is_active: bool
    model_config = {"from_attributes": True}

class MachineCreate(BaseModel):
    code: str
    name: str
    machine_type: str
    manufacturer: Optional[str] = None
    model: Optional[str] = None
    serial_number: Optional[str] = None
    department: Optional[str] = None
    location: Optional[str] = None
    installation_date: Optional[date] = None
    operating_hours: float = 0
    status: str = "Operational"
    technical_specs: Optional[str] = None

class MachineOut(MachineCreate):
    id: int
    model_config = {"from_attributes": True}

class ReportActivityCreate(BaseModel):
    activity_type: str
    description: str
    time_spent_minutes: int = 0

class ReportDowntimeEntry(BaseModel):
    time: Optional[str] = None
    duration_minutes: int = Field(ge=0)
    cause: str
    category: Optional[str] = None
    action: Optional[str] = None

class ReportTechnicalParameter(BaseModel):
    name: str
    value: str
    unit: Optional[str] = None
    status: Optional[str] = None

class DailyReportDetails(BaseModel):
    site_zone: Optional[str] = None
    operator_name: Optional[str] = None
    shift_leader: Optional[str] = None
    scheduled_hours: float = Field(default=24, ge=0)
    operating_hours: float = Field(default=0, ge=0)
    machine_start_time: Optional[str] = None
    machine_stop_time: Optional[str] = None
    production_actual: float = Field(default=0, ge=0)
    production_target: float = Field(default=0, ge=0)
    production_unit: str = "tonnes"
    production_cycles: int = Field(default=0, ge=0)
    downtime_entries: list[ReportDowntimeEntry] = Field(default_factory=list)
    maintenance_work: Optional[str] = None
    parts_replaced: Optional[str] = None
    anomalies_detected: Optional[str] = None
    mechanical_interventions: Optional[str] = None
    electrical_interventions: Optional[str] = None
    lubrication: Optional[str] = None
    critical_equipment_state: Optional[str] = None
    technical_parameters: list[ReportTechnicalParameter] = Field(default_factory=list)
    safety_incidents: int = Field(default=0, ge=0)
    dangerous_situations: Optional[str] = None
    safety_instructions_followed: Optional[bool] = None
    ppe_worn: Optional[bool] = None
    hse_anomalies: Optional[str] = None
    hse_corrective_actions: Optional[str] = None
    fuel_consumption: float = Field(default=0, ge=0)
    fuel_unit: str = "L"
    electricity_consumption_kwh: float = Field(default=0, ge=0)
    lubricant_consumption: float = Field(default=0, ge=0)
    lubricant_unit: str = "L"
    consumables_used: Optional[str] = None
    problems_encountered: Optional[str] = None
    probable_causes: Optional[str] = None
    corrective_actions: Optional[str] = None
    next_shift_recommendations: Optional[str] = None
    planned_work: Optional[str] = None
    operator_signature: Optional[str] = None
    shift_leader_signature: Optional[str] = None
    maintenance_manager_signature: Optional[str] = None
    production_manager_signature: Optional[str] = None

class ReportCreate(BaseModel):
    report_number: str
    report_date: date
    shift: str
    department: Optional[str] = None
    machine_id: int
    technician_id: int
    supervisor_id: Optional[int] = None
    hours_start: float
    hours_end: float
    machine_status: str
    observations: Optional[str] = None
    downtime_minutes: int = 0
    activities: list[ReportActivityCreate] = []
    details: Optional[DailyReportDetails] = None

class SparePartCreate(BaseModel):
    reference: str
    name: str
    description: Optional[str] = None
    category: Optional[str] = None
    quantity: int = 0
    minimum_stock: int = 0
    unit: str = "piece"
    location_id: Optional[int] = None
    supplier_id: Optional[int] = None
    purchase_price: float = 0

class StockMovementCreate(BaseModel):
    spare_part_id: int
    movement_type: str
    quantity: int = Field(gt=0)
    reference: Optional[str] = None
    from_location_id: Optional[int] = None
    to_location_id: Optional[int] = None
    machine_id: Optional[int] = None
    intervention_id: Optional[int] = None

class InterventionCreate(BaseModel):
    intervention_number: str
    machine_id: int
    component_id: Optional[int] = None
    report_id: Optional[int] = None
    problem_description: str
    fault_category: str = "CORRECTIVE"
    priority: str = "NORMAL"
    technician_id: Optional[int] = None
    start_date: datetime
    actions_performed: Optional[str] = None
    labor_hours: float = 0
    downtime_minutes: int = 0

class MaintenancePlanCreate(BaseModel):
    machine_id: int
    component_id: Optional[int] = None
    title: str
    maintenance_type: str = "PREVENTIVE"
    interval_hours: Optional[float] = None
    interval_days: Optional[int] = None
    next_due_date: Optional[date] = None
    next_due_hours: Optional[float] = None

