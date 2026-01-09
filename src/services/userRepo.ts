import { eq } from "drizzle-orm";
import { db } from "../db/client";
import { users } from "../db/schema";

export const findUserByUsername = async (username: string) => {
  const [user] = await db.select().from(users).where(eq(users.username, username)).limit(1);
  return user;
};

export const createUserIfNotExists = async (data: {
  username: string;
  passwordHash: string;
  role: (typeof users.role)["enumValues"][number];
  level: (typeof users.level)["enumValues"][number];
  unitId?: string | null;
}) => {
  const existing = await findUserByUsername(data.username);
  if (existing) return existing;
  const [inserted] = await db
    .insert(users)
    .values({
      username: data.username,
      passwordHash: data.passwordHash,
      role: data.role,
      level: data.level,
      unitId: data.unitId ?? null,
    })
    .returning();
  return inserted;
};