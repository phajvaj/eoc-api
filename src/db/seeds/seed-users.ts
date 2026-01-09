import { db, pool } from "../client";
import { users } from "../schema";
import { hashPassword } from "../../utils/password";
import { eq, sql } from "drizzle-orm";

const DEFAULT_ADMIN = {
  username: "admin",
  password: "admin123",
  role: "SUPER_ADMIN" as const,
  level: "ZONE" as const,
};

async function upsertUser({
  username,
  password,
  role,
  level,
}: {
  username: string;
  password: string;
  role: (typeof users.role)["enumValues"][number];
  level: (typeof users.level)["enumValues"][number];
}) {
  const existing = await db
    .select()
    .from(users)
    .where(eq(users.username, username))
    .limit(1);
  if (existing[0]) return existing[0];

  const [inserted] = await db
    .insert(users)
    .values({
      username,
      passwordHash: hashPassword(password),
      role,
      level,
    })
    .returning();
  return inserted;
}

export async function seedUsers() {
  // Ensure we write into the intended schema even if search_path from connection string is ignored
  await db.execute(sql`set search_path to eoc;`);
  const admin = await upsertUser(DEFAULT_ADMIN);
  console.log(`✅ Seeded admin user: ${admin.username}`);
}

if (import.meta.main) {
  seedUsers()
    .catch((err) => {
      console.error("❌ Seed users failed", err);
      process.exitCode = 1;
    })
    .finally(async () => {
      await pool.end();
    });
}