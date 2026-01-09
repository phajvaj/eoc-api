import { Elysia } from "elysia";
import { Role } from "../domain";

interface RBACOptions {
  roles?: Role[];
}

export const rbac = ({ roles }: RBACOptions) =>
  new Elysia().onBeforeHandle((ctx) => {
    const anyCtx = ctx as any;
    const user = anyCtx.user as { role: Role } | undefined;
    if (!user) {
      anyCtx.set.status = 401;
      throw new Error("Unauthorized");
    }
    if (roles && !roles.includes(user.role)) {
      anyCtx.set.status = 403;
      throw new Error("Forbidden: role");
    }
  });
