"use strict";

function createUserRepository(pg) {
  return {
    async findById(id) {
      const { rows } = await pg.query("SELECT id, username, display_name, role FROM trial_users WHERE id = $1", [id]);
      return rows[0] ?? null;            // không có dòng → null (để service quyết định làm gì)
    },
    async findByUsername(username) {
      const { rows } = await pg.query(
        "SELECT id, username, display_name, role, password_hash FROM trial_users WHERE username = $1",
        [username]
      );
      return rows[0] ?? null;
    },
  };
}

module.exports = { createUserRepository };