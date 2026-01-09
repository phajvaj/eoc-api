import { Elysia } from "elysia";
import { verifyJwt } from "../utils/jwt";
import { store } from "../store";

export const authMiddleware = new Elysia().derive(async ({ headers, set }) => {
  const auth = headers.authorization;
  if (!auth?.startsWith("Bearer ")) {
    set.status = 401;
    throw new Error("Unauthorized");
  }

  const token = auth.replace("Bearer ", "").trim();
  const payload = await verifyJwt(token);
  const user = store.users.find((u) => u.id === payload.userId);
  if (!user) {
    set.status = 401;
    throw new Error("Unauthorized");
  }

  return { user };
});
