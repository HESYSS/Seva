import { afterEach, expect, it } from "vitest";
import { adminAccess } from "./adminAccess";

const previous = process.env.BATTLE_ADMIN_TOKEN;
const previousLocalMode = process.env.BATTLE_LOCAL_MODE;
afterEach(() => {
  if (previous === undefined) delete process.env.BATTLE_ADMIN_TOKEN; else process.env.BATTLE_ADMIN_TOKEN = previous;
  if (previousLocalMode === undefined) delete process.env.BATTLE_LOCAL_MODE; else process.env.BATTLE_LOCAL_MODE = previousLocalMode;
});

it("denies scene data when admin token is absent or wrong", () => {
  delete process.env.BATTLE_LOCAL_MODE;
  delete process.env.BATTLE_ADMIN_TOKEN;
  expect(adminAccess(new Request("http://localhost/api/scenes/x"))?.status).toBe(503);
  process.env.BATTLE_ADMIN_TOKEN = "a-long-secret";
  expect(adminAccess(new Request("http://localhost/api/scenes/x"))?.status).toBe(401);
  expect(adminAccess(new Request("http://localhost/api/scenes/x", { headers: { authorization: "Bearer wrong" } }))?.status).toBe(401);
  expect(adminAccess(new Request("http://localhost/api/scenes/x", { headers: { authorization: "Bearer a-long-secret" } }))).toBeNull();
});

it("allows only loopback requests in explicit local mode", () => {
  process.env.BATTLE_LOCAL_MODE = "1";
  delete process.env.BATTLE_ADMIN_TOKEN;
  expect(adminAccess(new Request("http://localhost/api/maps"))).toBeNull();
  expect(adminAccess(new Request("http://127.0.0.1/api/maps"))).toBeNull();
  expect(adminAccess(new Request("https://example.com/api/maps"))?.status).toBe(503);
});
