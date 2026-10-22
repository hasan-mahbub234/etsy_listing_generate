/**
 * One shared MongoDB connection, re-used between requests (important on Vercel).
 * MongoDB is only used for the IP rate limit.
 */
import "server-only";
import { MongoClient } from "mongodb";
import { env } from "./env.js";

const g = globalThis;

export async function getDb() {
  const uri = env.mongoUri();
  if (!uri) return null;
  if (!g.__listmagicMongo) {
    const client = new MongoClient(uri, {
      serverSelectionTimeoutMS: 4000,
      connectTimeoutMS: 4000,
      maxPoolSize: 5,
    });
    g.__listmagicMongo = client.connect().catch((err) => {
      g.__listmagicMongo = null; // try again on the next request
      throw err;
    });
  }
  const client = await g.__listmagicMongo;
  return client.db(); // database name comes from the connection string (default "test")
}
