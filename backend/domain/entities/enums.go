package entities

const (
    RoleOwner  = "owner"
    RoleTenant = "tenant"
    RoleAdmin  = "admin"
)

const (
    StatusPending    = "pending"
    StatusInProgress = "in_progress"
    StatusDone		 = "done"
	StatusCancelled	 = "cancelled"
)

const (
	CategoryElectrical = "electrical"
	CategoryPlumbing = "plumbing"
	CategoryAirConditioner = "air_conditioner"
	CategoryFurniture = "furniture"
	CategoryInternet = "internet"
	CategoryOther = "other"
)
const RoleGuard = "guard"

// สถานะบัญชี user และสถานะรถ ใช้ค่าเดียวกัน
const (
	StatusActive   = "active"
	StatusInactive = "inactive"
)

const (
	VehicleCar        = "car"
	VehicleMotorcycle = "motorcycle"
)

// ผลการเช็กทะเบียน (GET /vehicles/check)
const (
	CheckResident = "resident"
	CheckInactive = "inactive"
	CheckNotFound = "not_found"
)

const (
	ReportOpen     = "open"
	ReportResolved = "resolved"
)
