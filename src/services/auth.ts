import { roleRank, Role, User } from "../domain";
import { store } from "../store";
import { verifyJwt } from "../utils/jwt";

export const findSessionUser = async (
  authHeader?: string | null
): Promise<User | undefined> => {
  if (!authHeader) return undefined;
  const token = authHeader.replace("Bearer", "").trim();
  if (!token) return undefined;
  try {
    const payload = await verifyJwt(token);
    return store.users.find((u) => u.id === payload.userId);
  } catch (err) {
    return undefined;
  }
};

export const requireUser = async (
  authHeader: string | null,
  set: { status?: number | string }
) => {
  const user = await findSessionUser(authHeader);
  if (!user) {
    set.status = 401;
    return undefined;
  }
  return user;
};

export const allowRoles = (user: User, allowed: Role[]) => allowed.includes(user.role);

export const allowMinRole = (user: User, minRole: Role) =>
  roleRank[user.role] >= roleRank[minRole];
