"use strict";

function createItemRepository(pg) {             // nhận pg từ ngoài vào (DI)
  return {
    async listAll() {
      const { rows } = await pg.query("SELECT id, name, total, active_loans FROM trial_items ORDER BY id");
      return rows;                              // mảng object: [{ id: 1, name: "Projector", total: 1 }, ...]
    },

    async findById(id) {
      const { rows } = await pg.query("SELECT id, name, total, active_loans FROM trial_items WHERE id = $1", [id]);
      return rows[0] ?? null;
    },

    async create({ name, total }) {
      const { rows } = await pg.query(
        "INSERT INTO trial_items (name, total) VALUES ($1, $2) RETURNING id, name, total, active_loans",
        [name, total]
      );
      return rows[0];
    },

    async updateIfAllowed(id, { name, total }) {
      const { rows } = await pg.query(
        `UPDATE trial_items
            SET name = COALESCE($2, name), total = COALESCE($3, total)
          WHERE id = $1 AND active_loans <= COALESCE($3, total)
      RETURNING id, name, total, active_loans`,
        [id, name, total]
      );
      return rows[0] ?? null;                     // 0 dòng → total mới quá nhỏ
    },
  };
}

module.exports = { createItemRepository };