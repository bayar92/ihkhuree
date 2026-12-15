// Changes only the admin's password, without re-running the seed (which
// rewrites site content). Put ADMIN_PASSWORD (and ADMIN_EMAIL if it is not the
// seed default) in .env, then:
//
//   npx tsx prisma/set-admin-password.ts
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

async function main() {
  try {
    process.loadEnvFile(".env");
  } catch {
    // No .env file: rely on variables already in the environment.
  }

  const email = process.env.ADMIN_EMAIL || "admin@ikhkhuree.mn";
  const password = process.env.ADMIN_PASSWORD ?? "";
  // bcrypt only uses the first 72 bytes.
  if (password.length < 12 || Buffer.byteLength(password) > 72) {
    console.error("ADMIN_PASSWORD must be 12 to 72 characters.");
    process.exit(1);
  }
  if (password === "Admin12345!") {
    console.error("ADMIN_PASSWORD is the public seed default; choose another.");
    process.exit(1);
  }

  const prisma = new PrismaClient();
  try {
    const { count } = await prisma.user.updateMany({
      where: { email, role: "admin" },
      data: { password: await bcrypt.hash(password, 10) },
    });
    if (!count) {
      console.error(`No admin user with email ${email}.`);
      process.exitCode = 1;
    } else {
      console.log(`✔ password changed for ${email}`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
