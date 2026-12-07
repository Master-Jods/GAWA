import { NextRequest, NextResponse } from "next/server";
import { IS_ADMIN_PORTAL } from "@/lib/portal";
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_SESSION_TTL_SECONDS,
  HARDCODED_ADMIN,
  resolveHardcodedAdminId,
  signAdminSessionToken,
  verifyAdminSessionToken,
  verifyHardcodedAdminCredentials,
} from "@/lib/server/admin-account";

export async function GET(req: NextRequest) {
  if (!IS_ADMIN_PORTAL) {
    return NextResponse.json({ authenticated: false }, { status: 403 });
  }

  const token = req.cookies.get(ADMIN_SESSION_COOKIE)?.value;
  const session = verifyAdminSessionToken(token);
  if (!session) {
    return NextResponse.json({ authenticated: false }, { status: 200 });
  }

  return NextResponse.json({
    authenticated: true,
    user: {
      id: session.id,
      email: session.email,
      displayName: session.displayName,
    },
  });
}

export async function POST(req: NextRequest) {
  if (!IS_ADMIN_PORTAL) {
    return NextResponse.json(
      { error: "Admin login is only available on the GAWA Admin Portal." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const email = typeof body?.email === "string" ? body.email : "";
    const password = typeof body?.password === "string" ? body.password : "";

    if (!verifyHardcodedAdminCredentials(email, password)) {
      return NextResponse.json(
        { error: "Invalid administrator credentials." },
        { status: 401 }
      );
    }

    const adminId = await resolveHardcodedAdminId();
    const token = signAdminSessionToken({
      id: adminId,
      email: HARDCODED_ADMIN.email,
      displayName: HARDCODED_ADMIN.displayName,
    });

    const res = NextResponse.json({
      authenticated: true,
      user: {
        id: adminId,
        email: HARDCODED_ADMIN.email,
        displayName: HARDCODED_ADMIN.displayName,
      },
    });

    res.cookies.set(ADMIN_SESSION_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: ADMIN_SESSION_TTL_SECONDS,
    });

    return res;
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ authenticated: false });
  res.cookies.set(ADMIN_SESSION_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}
