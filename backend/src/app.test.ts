import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { after, before, describe, it } from "node:test";
import type { Server } from "node:http";
import { createApp } from "./app.js";
import { disconnectPrisma } from "./lib/prisma.js";

describe("Express API smoke tests", () => {
  let server: Server;
  let baseUrl: string;

  before(async () => {
    const app = createApp();
    server = app.listen(0);
    await new Promise<void>((resolve) => server.once("listening", () => resolve()));
    const { port } = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve()))
    );
    await disconnectPrisma();
  });

  it("reports healthy API and connected PostgreSQL on /api/v1/health", async () => {
    const res = await fetch(`${baseUrl}/api/v1/health`);
    const body = (await res.json()) as {
      success: boolean;
      data: { status: string; database: string };
    };
    assert.equal(res.status, 200);
    assert.equal(body.success, true);
    assert.equal(body.data.status, "ok");
    assert.equal(body.data.database, "connected");
  });

  it("rejects unauthenticated access to protected endpoints with 401", async () => {
    const protectedPaths = [
      "/api/v1/auth/me",
      "/api/v1/academic-years",
      "/api/v1/students",
      "/api/v1/assessments",
      "/api/v1/results",
    ];

    for (const path of protectedPaths) {
      const res = await fetch(`${baseUrl}${path}`);
      assert.equal(res.status, 401, `Expected 401 for ${path}, got ${res.status}`);
    }
  });

  it("returns 400 for malformed login payload", async () => {
    const res = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "not-an-email", password: "" }),
    });
    assert.equal(res.status, 400);
  });

  it("returns 404 JSON for unknown routes", async () => {
    const res = await fetch(`${baseUrl}/api/v1/does-not-exist`);
    const body = (await res.json()) as {
      success: boolean;
      error: { code: string };
    };
    assert.equal(res.status, 404);
    assert.equal(body.success, false);
    assert.equal(body.error.code, "NOT_FOUND");
  });
});
