import { Elysia } from "elysia";
import { jwt } from "@elysiajs/jwt";

const JWT_SECRET = process.env.JWT_SECRET || "dev-secret-change-me";

// Create a tiny isolated Elysia instance with the JWT plugin to reuse sign/verify
const jwtPlugin = jwt({ name: "jwt", secret: JWT_SECRET, exp: "8h" });
const jwtHelper = new Elysia().use(jwtPlugin).decorator.jwt;

export interface JwtPayload {
  userId: string;
  role: string;
  level: string;
  unitId?: string;
}

export const signJwt = async (payload: JwtPayload) => jwtHelper.sign(payload as any);

export const verifyJwt = async (token: string): Promise<JwtPayload> => {
  const result = await jwtHelper.verify(token);
  if (!result) throw new Error("Invalid token");
  return result as unknown as JwtPayload;
};
