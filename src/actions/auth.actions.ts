"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { AuthError } from "next-auth";
import bcrypt from "bcryptjs";
import { auth, signIn, signOut } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from "@/lib/validations/auth";

export type ActionState = {
  error?: string;
  success?: string;
  fieldErrors?: Record<string, string[] | undefined>;
};

export async function loginAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return {
      error: "Verifique os campos informados.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    await signIn("credentials", {
      email: parsed.data.email,
      password: parsed.data.password,
      redirectTo: "/dashboard",
    });
  } catch (error) {
    if (error instanceof AuthError) {
      if (error.type === "CredentialsSignin") {
        return { error: "E-mail ou senha incorretos." };
      }
      return { error: "Não foi possível entrar agora. Tente novamente." };
    }
    throw error;
  }

  return {};
}

export async function registerAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = registerSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    handle: formData.get("handle") ?? "",
  });

  if (!parsed.success) {
    return {
      error: "Corrija os campos destacados antes de continuar.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { name, email, password, handle } = parsed.data;

  const existingEmail = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (existingEmail) {
    return {
      error: "Já existe uma conta cadastrada com este e-mail.",
      fieldErrors: { email: ["Este e-mail já está em uso."] },
    };
  }

  if (handle) {
    const existingHandle = await prisma.user.findUnique({
      where: { handle },
      select: { id: true },
    });

    if (existingHandle) {
      return {
        error: "Este @handle já está sendo usado por outro leitor.",
        fieldErrors: { handle: ["Escolha outro @handle."] },
      };
    }
  }

  const passwordHash = await bcrypt.hash(password, 10);

  await prisma.user.create({
    data: {
      name,
      email,
      passwordHash,
      handle,
      timezone: "America/Sao_Paulo",
    },
  });

  try {
    await signIn("credentials", {
      email,
      password,
      redirectTo: "/dashboard",
    });
  } catch (error) {
    if (error instanceof AuthError) {
      redirect("/login?registered=1");
    }
    throw error;
  }

  return {};
}

export async function logoutAction() {
  await signOut({ redirectTo: "/login" });
}

export async function updateProfileAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Sessão expirada. Faça login novamente." };
  }

  const parsed = updateProfileSchema.safeParse({
    name: formData.get("name"),
    handle: formData.get("handle") ?? "",
    timezone: formData.get("timezone"),
  });

  if (!parsed.success) {
    return {
      error: "Verifique os campos destacados.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { name, handle, timezone } = parsed.data;

  if (handle) {
    const existingHandle = await prisma.user.findFirst({
      where: {
        handle,
        NOT: { id: session.user.id },
      },
      select: { id: true },
    });

    if (existingHandle) {
      return {
        error: "Este @handle já está em uso por outro leitor.",
        fieldErrors: { handle: ["Este @handle não está disponível."] },
      };
    }
  }

  await prisma.user.update({
    where: { id: session.user.id },
    data: {
      name,
      handle,
      timezone,
    },
  });

  revalidatePath("/profile");
  revalidatePath("/dashboard");

  return { success: "Perfil atualizado com sucesso!" };
}
