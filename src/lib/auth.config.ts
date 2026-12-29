import type { NextAuthConfig } from "next-auth";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/books",
  "/read",
  "/sessions",
  "/profile",
];

const AUTH_ROUTES = ["/login", "/register"];

export const authConfig = {
  trustHost: true,
  pages: {
    signIn: "/login",
  },
  session: {
    strategy: "jwt",
  },
  providers: [],
  callbacks: {
    authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = Boolean(auth?.user);
      const pathname = nextUrl.pathname;

      const isProtected = PROTECTED_PREFIXES.some(
        (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
      );

      if (isProtected) {
        return isLoggedIn;
      }

      const isAuthRoute = AUTH_ROUTES.some(
        (route) => pathname === route || pathname.startsWith(`${route}/`)
      );

      if (isAuthRoute && isLoggedIn) {
        return Response.redirect(new URL("/dashboard", nextUrl));
      }

      return true;
    },
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id;
        token.handle = user.handle ?? null;
        token.timezone = user.timezone ?? "America/Sao_Paulo";
      }

      if (trigger === "update" && session) {
        if (typeof session.name === "string") {
          token.name = session.name;
        }
        if ("handle" in session) {
          token.handle = session.handle ?? null;
        }
        if (typeof session.timezone === "string") {
          token.timezone = session.timezone;
        }
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user && typeof token.id === "string") {
        session.user.id = token.id;
        session.user.handle =
          typeof token.handle === "string" ? token.handle : null;
        session.user.timezone =
          typeof token.timezone === "string"
            ? token.timezone
            : "America/Sao_Paulo";
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
