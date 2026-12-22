import { prisma } from "./db.js";

const demoUsers = [
  { displayName: "Demo Clinician", role: "clinician" as const },
  { displayName: "Demo Admin", role: "admin" as const },
];

for (const u of demoUsers) {
  const existing = await prisma.user.findFirst({
    where: { displayName: u.displayName, role: u.role },
  });
  if (!existing) {
    await prisma.user.create({ data: u });
  }
}

console.log("Seeded demo users");
await prisma.$disconnect();