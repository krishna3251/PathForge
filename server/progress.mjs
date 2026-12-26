import { jwtVerify } from "jose";
import { endpoint, validLesson, count } from "../lab/profile.mjs";

const origin = "https://pathforge-one.vercel.app";
const headers = {
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
  "Cache-Control": "private, no-store",
};
const empty = (status) => new Response(null, { status, headers });
export function progressHandler(keys, merge) {
  return {
    async fetch(req) {
      if (req.headers.get("Origin") !== origin) return empty(403);
      if (req.method === "OPTIONS") return empty(204);
      if (req.method !== "POST") return empty(405);
      const token = req.headers
        .get("Authorization")
        ?.match(/^Bearer (\S+)$/i)?.[1];
      if (!token) return empty(401);
      let id;
      try {
        const { payload } = await jwtVerify(token, keys, {
          issuer: new URL(endpoint).origin,
          algorithms: ["EdDSA", "Ed25519"],
          requiredClaims: ["sub", "exp"],
        });
        id = payload.sub;
        if (
          typeof id !== "string" ||
          !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id) ||
          payload.role === "anonymous"
        )
          return empty(401);
      } catch {
        return empty(401);
      }
      if (Number(req.headers.get("Content-Length")) > 1024) return empty(413);
      const body = await req.json().catch(() => null);
      // A stale tab must never merge marks after an account switch.
      if (body?.account !== id) return empty(403);
      const list = body.completed;
      if (
        !Array.isArray(list) ||
        list.length > count ||
        !list.every(validLesson)
      )
        return empty(400);
      try {
        const completed = await merge(id, [...new Set(list)]);
        return Response.json({ completed }, { headers });
      } catch {
        return empty(503);
      }
    },
  };
}
