import { Prisma, PrismaClient } from "@prisma/client";

/*
 * Connection settings for the hosted database (small plan, slow TLS handshakes).
 * Prisma's defaults close idle connections after 5 minutes and give a new
 * connection only 5 seconds to open. When traffic returned, a page opened about
 * ten connections at once, the handshakes passed 5 seconds, and every query
 * failed ("Can't reach database server", then "Timed out fetching a new
 * connection"). These defaults keep connections open, allow slow handshakes,
 * and open fewer at a time. A value already in DATABASE_URL always wins.
 */
const CONNECTION_DEFAULTS: Record<string, string> = {
  connection_limit: "6",
  connect_timeout: "30",
  pool_timeout: "30",
  max_idle_connection_lifetime: "3600",
};

function databaseUrl(): string | undefined {
  const raw = process.env.DATABASE_URL;
  if (!raw) return undefined;
  try {
    const url = new URL(raw);
    for (const [key, value] of Object.entries(CONNECTION_DEFAULTS)) {
      if (!url.searchParams.has(key)) url.searchParams.set(key, value);
    }
    return url.toString();
  } catch {
    return raw;
  }
}

// Errors where the query never reached the database, so trying again is safe.
const RETRYABLE = new Set(["P1001", "P1002", "P1017", "P2024"]);
const READS = new Set([
  "findUnique",
  "findUniqueOrThrow",
  "findFirst",
  "findFirstOrThrow",
  "findMany",
  "count",
  "aggregate",
  "groupBy",
]);

function isRetryable(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError) return RETRYABLE.has(error.code);
  if (error instanceof Prisma.PrismaClientInitializationError) {
    return !error.errorCode || RETRYABLE.has(error.errorCode);
  }
  return false;
}

// The retry extension changes no types, so the client keeps the plain PrismaClient type.
function createClient(): PrismaClient {
  const url = databaseUrl();
  return new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
    ...(url ? { datasourceUrl: url } : {}),
  }).$extends({
    name: "retry-reads",
    query: {
      async $allOperations({ operation, args, query }) {
        if (!READS.has(operation)) return query(args);
        try {
          return await query(args);
        } catch (error) {
          if (!isRetryable(error)) throw error;
          await new Promise((resolve) => setTimeout(resolve, 1500));
          return query(args);
        }
      },
    },
  }) as unknown as PrismaClient;
}

type Db = PrismaClient;
const globalForPrisma = globalThis as unknown as { prisma?: Db; prismaWarm?: boolean };

export const db: Db = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;

// In production, keep one connection in use so the pool never goes fully idle.
if (process.env.NODE_ENV === "production" && !globalForPrisma.prismaWarm && process.env.DATABASE_URL) {
  globalForPrisma.prismaWarm = true;
  const ping = () => db.$queryRaw`SELECT 1`.catch(() => undefined);
  void ping();
  setInterval(ping, 60_000).unref();
}
