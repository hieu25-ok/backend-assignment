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
  };
}

module.exports = { createItemRepository };