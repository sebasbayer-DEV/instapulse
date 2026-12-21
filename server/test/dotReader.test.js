import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import express from "express";

test("Dot reader isolates accounts and only returns allowlisted cached metrics", async t => {
  const dir = mkdtempSync(join(tmpdir(), "dot-test-"));
  process.env.DATA_DIR = dir;
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const { installDotReader } = await import("../src/lib/dotReader.js");
  const { cacheSet } = await import("../src/lib/cache.js");
  const { loadJson, saveJson } = await import("../src/lib/jsonStore.js");
  const app = express();
  installDotReader(app, (req, res, next) => {
    if (req.get("x-test-owner") !== "yes") return res.sendStatus(401);
    req.ig = { igUserId: "12345" };
    next();
  });
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const call = (path, method = "GET", headers = {}) => fetch(
    "http://127.0.0.1:" + server.address().port + "/api/dot/v1/" + path, { method, headers });
  const owner = { "x-test-owner": "yes" };
  const issue = async () => {
    const res = await call("access", "POST", owner);
    assert.equal(res.status, 201);
    return { Authorization: "Bearer " + (await res.json()).token };
  };
  const reader = await issue();
  const file = "dot-reader.json";
  assert.deepEqual(Object.keys(loadJson("12345", file)).sort(), ["expiresAt", "hash"]);
  assert.equal((await (await call("access","GET",owner)).json()).token, undefined);
  for (const method of ["POST","DELETE","GET"]) assert.equal((await call("access",method,reader)).status,401);
  for (const section of ["account","posts","audience"]) {
    assert.equal((await call(section)).status,401);
    assert.equal((await call(section,"GET",reader)).status,404);
    for (const method of ["POST","PUT","PATCH","DELETE"]) assert.equal((await call(section,method,reader)).status,405);
  }
  cacheSet("account:12345", { profile:{username:"example"}, insights:{reach:100, private:"hidden"} }, -1);
  cacheSet("account:67890", { profile:{username:"hidden"} });
  cacheSet("media:12345:50", {media:[{ caption:"post", transcript:"hidden", mediaUrl:"hidden",
    insights:{reach:100, likes:9, saved:1, private:"hidden"} }]});
  cacheSet("demographics:12345", {age:[{key:"25-34", pct:20, private:"hidden"}],errors:["hidden"]});
  const get = async section => {
    const res = await call(section,"GET",reader);
    assert.equal(res.status,200);
    assert.match(res.headers.get("cache-control"), /no-store/);
    const body = await res.json();
    assert.doesNotMatch(JSON.stringify(body), /hidden/);
    return body;
  };
  assert.equal((await get("account")).stale,true);
  assert.equal((await get("posts")).data[0].engagementRatePct,10);
  assert.equal((await get("audience")).demographics.data.age[0].pct,20);
  assert.equal((await call("account?igUserId=67890","GET",reader)).status,400);
  assert.equal((await call("account","GET",{ Authorization:reader.Authorization.replace("12345","67890") })).status,401);
  const next = await issue();
  assert.equal((await call("account","GET",reader)).status,401);
  assert.equal((await call("account","GET",next)).status,200);
  await call("access","DELETE",owner);
  assert.equal((await call("account","GET",next)).status,401);
  const expired = await issue();
  saveJson("12345", file, { ...loadJson("12345",file), expiresAt:Date.now()-1 });
  assert.equal((await call("account","GET",expired)).status,401);
  const schema = await (await call("openapi.json")).json();
  assert.deepEqual(Object.keys(schema.paths),["account","posts","audience"].map(s => "/api/dot/v1/"+s));
});
