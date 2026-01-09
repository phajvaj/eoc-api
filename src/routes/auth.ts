import { Elysia, t } from "elysia";
import { store } from "../store";
import { signJwt } from "../utils/jwt";

export const authRoutes = new Elysia({ prefix: "/auth" }).post(
  "/login",
  async ({ body, set }) => {
    const { username, password } = body;
    const user = store.users.find(
      (u) => u.username === username && u.password === password
    );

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
