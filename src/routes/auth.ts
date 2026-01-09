import { Elysia, t } from "elysia";
import { signJwt } from "../utils/jwt";
import { findUserByUsername } from "../services/userRepo";
import { verifyPassword } from "../utils/password";
import { store } from "../store";

export const authRoutes = new Elysia({ prefix: "/auth" }).post(
  "/login",
  async ({ body, set }) => {
    const { username, password } = body;

    // Try DB first
    const dbUser = await findUserByUsername(username);
    const matchedDbUser = dbUser && verifyPassword(password, dbUser.passwordHash);

    const user = matchedDbUser
      ? {
          id: dbUser.id,
          username: dbUser.username,
          role: dbUser.role,
          level: dbUser.level,
          unitId: dbUser.unitId ?? undefined,
        }
      : store.users.find((u) => u.username === username && u.password === password);

    if (!user) {
      set.status = 401;
      return { error: "invalid credentials" };
    }

    const token = await signJwt({
      userId: user.id,
      role: user.role,
      level: user.level,
      unitId: user.unitId,
    });

    return {
      accessToken: token,
      user: {
        id: user.id,
        role: user.role,
        level: user.level,
        unitId: user.unitId,
      },
    };
  },
  { body: t.Object({ username: t.String(), password: t.String() }) }
);
