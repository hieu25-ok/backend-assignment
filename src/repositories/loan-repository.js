"use strict";

function toLoan(row) {                    // tên cột trong DB → tên field của API
  return {
    id: row.id,
    userId: row.owner_id,
    itemId: row.item_id,
    status: row.status,
    createdAt: row.created_at,
  };
}

function createLoanRepository(pg) {
  return {
    async createIfAvailable({ userId, itemId }) {
      const client = await pg.connect();  // giữ MỘT kết nối cho cả transaction
      try {
        await client.query("BEGIN");

        const reserved = await client.query(
          `UPDATE trial_items
              SET active_loans = active_loans + 1
            WHERE id = $1 AND active_loans < total`,   // kiểm tra + ghi trong 1 lệnh
          [itemId]
        );
        if (reserved.rowCount === 0) {    // không dòng nào được sửa = hết hàng
          await client.query("ROLLBACK");
          return null;
        }

        const { rows } = await client.query(
          "INSERT INTO trial_loans (item_id, owner_id) VALUES ($1, $2) RETURNING *",
          [itemId, userId]
        );
        await client.query("COMMIT");     // lưu CẢ HAI thay đổi
        return toLoan(rows[0]);
      } catch (err) {
        await client.query("ROLLBACK");   // lỗi giữa chừng → hủy cả hai
        throw err;
      } finally {
        client.release();                 // luôn trả kết nối về pool
      }
    },

    async findById(id) {
      const { rows } = await pg.query("SELECT * FROM trial_loans WHERE id = $1", [id]);
      return rows[0] ? toLoan(rows[0]) : null;
    },

    async listByUser(userId) {
      const { rows } = await pg.query(
        "SELECT * FROM trial_loans WHERE owner_id = $1 ORDER BY created_at DESC",
        [userId]
      );
      return rows.map(toLoan);
    },
  };
}

module.exports = { createLoanRepository };