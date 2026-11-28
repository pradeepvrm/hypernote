import { PrismaClient } from "@prisma/client";
import path from "node:path";
import fs from "node:fs";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
  prismaUrl?: string;
};

/**
 * The database lives in a single SQLite file so the whole app can be backed up
 * by copying one file. `NOTES_DB_PATH` may be an absolute path (recommended on
 * a server) or relative to the working directory.
 */
function resolveDbUrl() {
  const raw = process.env.NOTES_DB_PATH?.trim() || "./data/notes.db";

  const file = path.isAbsolute(raw) ? raw : path.join(process.cwd(), raw);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  return `file:${file}`;
}

const url = resolveDbUrl();

if (globalForPrisma.prisma && globalForPrisma.prismaUrl !== url) {
  void globalForPrisma.prisma.$disconnect();
  globalForPrisma.prisma = undefined;
}

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasourceUrl: url,
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

globalForPrisma.prismaUrl = url;

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
