import { neon } from "@neondatabase/serverless";
import { createRemoteJWKSet } from "jose";
import { endpoint } from "../lab/profile.mjs";
import { progressHandler } from "./progress.mjs";

const keys = createRemoteJWKSet(new URL(endpoint + "/.well-known/jwks.json"));
export default progressHandler(keys, async (id, lessons) => {
  const sql = neon(process.env.DATABASE_URL);
  const [, rows] = await sql.transaction([
    sql`INSERT INTO pf_progress.completions (learner,lesson)
       SELECT ${id}::uuid, unnest(${lessons}::smallint[])
       ON CONFLICT DO NOTHING`,
    sql`SELECT lesson FROM pf_progress.completions WHERE learner=${id}::uuid ORDER BY lesson`,
  ]);
  return rows.map((row) => row.lesson);
});
