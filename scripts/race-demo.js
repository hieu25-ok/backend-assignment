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

async function borrow(username, token, itemId) {
  const res = await fetch(`${BASE}/loans`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ itemId }),
  });
  const body = await res.json();
  return `${username}: ${res.status} ${body.error?.code ?? "loan " + body.id}`;
}

async function main() {
  const [alice, bob] = await Promise.all([login("alice"), login("bob")]);
  // Gửi CẢ HAI request rồi mới chờ → chúng chạy đồng thời
  const results = await Promise.all([borrow("alice", alice, 1), borrow("bob", bob, 1)]);
  console.log(results.join("\n"));

  const { items } = await (await fetch(`${BASE}/items`)).json();
  console.log("Projector after the race:", items.find((item) => item.id === 1));
}

main().catch((err) => {
  console.error("Demo failed:", err.message);
  process.exitCode = 1;
});