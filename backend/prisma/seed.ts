import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const PUBLIC_TYPE = "PUBLIC" as const;

const initialPublicRooms = ["General", "Tech", "Gaming"] as const;

async function main(): Promise<void> {
  for (const roomName of initialPublicRooms) {
    const exists = await prisma.conversation.findFirst({
      where: {
        type: PUBLIC_TYPE,
        name: roomName,
      },
      select: { id: true },
    });

    if (!exists) {
      await prisma.conversation.create({
        data: {
          type: PUBLIC_TYPE,
          name: roomName,
        },
      });
    }
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error: unknown) => {
    console.error("Seed failed:", error);
    await prisma.$disconnect();
    throw error;
  });
