import { prisma } from "../../shared/index.js";

type LoginInput = {
  username: string;
};

export async function loginOrCreateUser(input: LoginInput) {
  const normalizedUsername = input.username.trim();

  const existingUser = await prisma.user.findUnique({
    where: { username: normalizedUsername },
  });

  if (existingUser) {
    return existingUser;
  }

  return prisma.user.create({
    data: { username: normalizedUsername },
  });
}
