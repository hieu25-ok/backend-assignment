"use strict";
const { withTransaction } = require("./transaction");

function toLoan(row) {                    // tên cột trong DB → tên field của API
  return {
    id: row.id,
    userId: row.owner_id,
    itemId: row.item_id,
    status: row.status,
    createdAt: row.created_at,
    returnedAt: row.returned_at,
  };
}

function createLoanRepository(pg) {
  return {
    async createIfAvailable({ userId, itemId }) {
      return withTransaction(pg, async (client) => {
        const reserved = await client.query(
          `UPDATE trial_items
              SET active_loans = active_loans + 1
            WHERE id = $1 AND active_loans < total`,
          [itemId]
        );
        if (reserved.rowCount === 0) return null;      // hết hàng

        const { rows } = await client.query(
          "INSERT INTO trial_loans (item_id, owner_id) VALUES ($1, $2) RETURNING *",
          [itemId, userId]
        );
        return toLoan(rows[0]);
      });
    },

    async returnIfActive(loanId) {
      return withTransaction(pg, async (client) => {
        const { rows } = await client.query(
          `UPDATE trial_loans
              SET status = 'returned', returned_at = now()
            WHERE id = $1 AND status = 'active'
        RETURNING *`,                                  // chỉ loan CÒN active mới khớp
          [loanId]
        );
        if (rows.length === 0) return null;            // đã trả rồi → không trừ gì cả

        await client.query(
          "UPDATE trial_items SET active_loans = active_loans - 1 WHERE id = $1",
          [rows[0].item_id]
        );
        return toLoan(rows[0]);
      });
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