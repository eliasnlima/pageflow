import type { DefaultSession } from "next-auth";
import "next-auth/jwt";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      handle: string | null;
      timezone: string;
    } & DefaultSession["user"];
  }

  interface User {
    handle?: string | null;
    timezone?: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    handle?: string | null;
    timezone?: string;
  }
}
