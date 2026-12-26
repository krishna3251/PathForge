import test from "node:test";
import assert from "node:assert/strict";
import { trace, graphLessons } from "../lab/search.mjs";
import { create, advance, detect, turnSignal } from "../lab/navigation.mjs";
import { progressHandler } from "../server/progress.mjs";
import { generateKeyPair, SignJWT } from "jose";
import { endpoint, count } from "../lab/profile.mjs";
test("BFS and DFS show the actual queue, stack and visit order", () => {
  assert.equal(count, graphLessons.length + 4);
  const b = trace("BFS"),
    d = trace("DFS");
  assert.deepEqual(b.at(-1).path, [3, 4, 5]);
  assert.deepEqual(d.at(-1).path, [3, 0, 1, 2, 5]);
  assert.equal(b[1].pending[0], 4);
  assert.equal(d[1].pending[0], 1);
  for (const frames of [b, d])
    for (let i = 1; i < frames.length; i++)
      assert.equal(frames[i - 1].pending[0], frames[i].current);
});
test("A* and Dijkstra agree at every delay setting, including ties", () => {
  for (let delay = 0; delay <= 280; delay += 14) {
    const a = trace("A*", delay),
      d = trace("Dijkstra", delay);
    assert.equal(a.at(-1).cost, Math.min(168 + delay, 336));
    assert.equal(a.at(-1).cost, d.at(-1).cost);
    if (!delay) assert.ok(a.length < d.length);
  }
});
test("adaptive traffic finishes trips in dry and wet conditions", () => {
  for (const rain of [true, false]) {
    const s = create();
    s.adaptive = true;
    s.rain = rain;
    for (let i = 0; i < 9000; i++) {
      advance(s);
      assert.equal(detect(s), null);
      if (rain) assert.ok(s.cars.every((c) => !c.pass));
    }
    assert.ok(s.extensions > 0);
    assert.ok(s.cars.every((c) => c.journeys > 0));
  }
});
test("signed profiles merge monotonically across sessions and reject mismatches", async () => {
  const { privateKey, publicKey } = await generateKeyPair("EdDSA");
  const account = crypto.randomUUID(),
    other = crypto.randomUUID(),
    users = new Map();
  const sign = (id, exp = "1m") =>
    new SignJWT({})
      .setProtectedHeader({ alg: "EdDSA" })
      .setIssuer(new URL(endpoint).origin)
      .setSubject(id)
      .setExpirationTime(exp)
      .sign(privateKey);
  const handler = progressHandler(publicKey, async (id, list) => {
    users.set(id, [...new Set([...(users.get(id) || []), ...list])]);
    return users.get(id);
  });
  const post = async (id, completed, token) =>
    handler.fetch(
      new Request("https://localhost/", {
        method: "POST",
        headers: {
          Origin: "https://pathforge-one.vercel.app",
          Authorization: "Bearer " + token,
        },
        body: JSON.stringify({ account: id, completed }),
      }),
    );
  const a = await sign(account),
    b = await sign(other);
  assert.equal((await post(account, [0], "")).status, 401);
  assert.equal((await post(account, [0], await sign(account, 1))).status, 401);
  assert.equal((await post(account, [2], b)).status, 403);
  assert.equal((await post(account, [8], a)).status, 400);
  assert.equal((await post(account, [4, 5], a)).status, 200);
  assert.deepEqual(
    await (await post(account, [0, 5], await sign(account))).json(),
    { completed: [4, 5, 0] },
  );
  assert.deepEqual(await (await post(other, [], b)).json(), { completed: [] });
});

test("approach indicators use the planned turn and reverse after a pass", () => {
  const c = create().cars[0];
  Object.assign(c, { a: 0, b: 1, plan: [1, 4], s: 20 });
  assert.equal(turnSignal(c), 0);
  c.s = 50;
  assert.equal(turnSignal(c), 1);
  c.plan = [1, 2];
  assert.equal(turnSignal(c), 0);
  c.pass = {};
  c.stage = "out";
  assert.equal(turnSignal(c), -1);
  c.stage = "return";
  assert.equal(turnSignal(c), 1);
});
