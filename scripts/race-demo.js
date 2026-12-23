"use strict";
const BASE = process.env.BASE_URL ?? "http://localhost:3000";

async function login(username) {
  const res = await fetch(`${BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password: "demo-pass" }),
  });
  if (!res.ok) throw new Error(`Login failed for ${username}: ${res.status}`);
  return (await res.json()).accessToken;
}

async function post(path, token, body) {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body ?? {}),
  });
  return { status: res.status, body: await res.json() };
}

async function showProjector(label) {
  const { items } = await (await fetch(`${BASE}/items`)).json();
  console.log(label, items.find((item) => item.id === 1));
}

async function main() {
  const tokens = await Promise.all([login("alice"), login("bob")]);

  // 1. Hai người cùng mượn chiếc cuối cùng
  const borrows = await Promise.all(tokens.map((token) => post("/loans", token, { itemId: 1 })));
  console.log("Borrow race:", borrows.map((r) => r.status));
  await showProjector("After borrow:");

  const winner = borrows.findIndex((r) => r.status === 201);
  if (winner === -1) throw new Error("Nobody got the unit, run setup-db first");

  // 2. Người thắng bấm "trả" hai lần cùng lúc
  const path = `/loans/${borrows[winner].body.id}/return`;
  const returns = await Promise.all([post(path, tokens[winner]), post(path, tokens[winner])]);
  console.log("Return race:", returns.map((r) => r.status));
  await showProjector("After return:");
}

main().catch((err) => {
  console.error("Demo failed:", err.message);
  process.exitCode = 1;
});