package services

import "dormmate-backend/domain/entities"

// normalizePage ใส่ค่า default ให้ page / limit (page เริ่ม 1, limit 20, สูงสุด 100)
func normalizePage(page, limit int64) (int64, int64) {
	if page < 1 {
		page = 1
	}
	if limit < 1 {
		limit = 20
	}
	if limit > 100 {
		limit = 100
	}
	return page, limit
}

func newPagination(page, limit, total int64) entities.Pagination {
	return entities.Pagination{
		Page:       page,
		Limit:      limit,
		Total:      total,
		TotalPages: (total + limit - 1) / limit, // ปัดขึ้น
	}
}
