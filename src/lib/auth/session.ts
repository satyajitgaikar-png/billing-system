import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { signSessionToken, verifySessionToken } from "@/lib/auth/crypto";
import type { SessionUser, UserRole } from "@/types";

export const SESSION_COOKIE_NAME = "btc_session";

interface SessionPayload extends SessionUser {
  exp: number;
}

export function createSessionResponse<T>(
  data: T,
  user: SessionUser,
  status = 200
): NextResponse {
  const payload: SessionPayload = {
    ...user,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
  };
  const token = signSessionToken(payload);
  const res = NextResponse.json(data, { status });
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}

export function clearSessionResponse(): NextResponse {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  const payload = verifySessionToken<SessionPayload>(token);
  if (!payload) return null;
  if (Date.now() > payload.exp) return null;
  return {
    id: payload.id,
    employee_code: payload.employee_code,
    full_name: payload.full_name,
    email: payload.email,
    role: payload.role,
  };
}

export async function requireRole(
  allowedRoles: UserRole[]
): Promise<{ user: SessionUser } | { error: NextResponse }> {
  const user = await getSessionUser();
  if (!user) {
    return {
      error: NextResponse.json(
        { error: "Authentication required. Please log in." },
        { status: 401 }
      ),
    };
  }
  if (!allowedRoles.includes(user.role)) {
    return {
      error: NextResponse.json(
        { error: `Access denied. Requires role: ${allowedRoles.join(" or ")}.` },
        { status: 403 }
      ),
    };
  }
  return { user };
}
