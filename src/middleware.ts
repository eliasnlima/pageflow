import NextAuth from "next-auth";
import { authConfig } from "@/lib/auth.config";

export default NextAuth(authConfig).auth;

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/books/:path*",
    "/read/:path*",
    "/sessions/:path*",
    "/profile/:path*",
    "/login",
    "/register",
  ],
};
