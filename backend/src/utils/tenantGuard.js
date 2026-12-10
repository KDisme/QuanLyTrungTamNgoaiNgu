/**
 * C4 FIX: Helper kiểm tra ID thuộc tenant
 *
 * Áp dụng ở mọi điểm nhận ID từ client (classIds, studentIds, teacherIds,
 * branchId, roomId, examSetId...) để ngăn IDOR liên tenant.
 *
 * @param {object} client  - pg PoolClient (hoặc pool) đang trong transaction
 * @param {string} table   - Tên bảng cần kiểm tra (VD: 'classes', 'users')
 * @param {number[]} ids   - Mảng ID cần kiểm tra
 * @param {number} tenantId
 * @throws {Error} 403 nếu có bất kỳ ID nào không thuộc tenant
 */
async function assertBelongsToTenant(client, table, ids, tenantId) {
  if (!Array.isArray(ids) || ids.length === 0) return;
  // R4 FIX: Khử trùng mảng ID để tránh tính sai length khi có ID trùng lặp
  const uniqueIds = [...new Set(ids.filter((id) => id != null && !isNaN(Number(id))).map(Number))];
  if (uniqueIds.length === 0) return;

  // R4 FIX: Kiểm tra ID có thuộc tenant hiện tại không trong 1 query duy nhất
  // Tránh tiết lộ ID có tồn tại ở tenant khác hay không (Information Leak)
  const result = await client.query(
    `SELECT id FROM ${table} WHERE id = ANY($1::int[]) AND tenant_id = $2`,
    [uniqueIds, tenantId]
  );

  if (result.rows.length !== uniqueIds.length) {
    const err = new Error(`Dữ liệu yêu cầu trong "${table}" không tồn tại hoặc bạn không có quyền truy cập`);
    err.status = 404;
    throw err;
  }
}

/**
 * Shorthand: kiểm tra một ID đơn lẻ
 */
async function assertSingleBelongsToTenant(client, table, id, tenantId) {
  if (id == null) return;
  return assertBelongsToTenant(client, table, [Number(id)], tenantId);
}

module.exports = { assertBelongsToTenant, assertSingleBelongsToTenant };
