import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { eq } from "drizzle-orm";

for (const envFile of [".env", ".env.local"]) {
  if (existsSync(envFile)) loadEnvFile(envFile);
}

const sampleCategories = [
  { name: "Audio & Video", description: "Cameras, microphones, and recording gear." },
  { name: "Hand Tools", description: "Everyday tools for measuring, fixing, and making." },
  { name: "Power Tools", description: "Reliable tools for bigger workshop projects." },
  { name: "Lighting", description: "Lights and accessories for clear, bright work." },
  { name: "Outdoor", description: "Shared equipment for projects and activities outside." },
  { name: "Electronics", description: "Useful electronics and workshop accessories." },
];

const sampleItems = [
  { category: "Audio & Video", name: "Mirrorless Camera Kit", description: "A compact camera kit for documenting a project, recording a workshop, or capturing a community event.", usageGuidelines: "Please return the camera, lens, battery, and charger together. Keep the lens cap on when not in use.", quantity: 2 },
  { category: "Hand Tools", name: "Precision Screwdriver Set", description: "A neatly organized set for careful repairs, small builds, and electronics work.", usageGuidelines: "Return all bits to their labeled slots before handing the case back.", quantity: 5 },
  { category: "Power Tools", name: "Cordless Drill Set", description: "A versatile cordless drill with two batteries and a starter set of bits for home and workshop projects.", usageGuidelines: "Use eye protection and return both batteries with the charger.", quantity: 3 },
  { category: "Lighting", name: "Portable LED Panel", description: "A dimmable LED panel that makes product photos, interviews, and indoor projects easier to see.", usageGuidelines: "Includes stand mount and power cable. Let the panel cool before packing it away.", quantity: 3 },
  { category: "Outdoor", name: "Weekend Camping Kit", description: "A practical shared kit with a two-person tent, ground sheet, and compact lantern for a short trip.", usageGuidelines: "Please dry the tent before returning it and report any missing parts.", quantity: 2 },
  { category: "Electronics", name: "Portable Projector", description: "An easy-to-carry projector for sharing a presentation, screening a film, or showing a prototype.", usageGuidelines: "Allow the projector to cool before disconnecting power. Return with remote and HDMI cable.", quantity: 1 },
  { category: "Hand Tools", name: "Digital Measuring Kit", description: "A digital caliper and tape measure for accurate, repeatable measurements during a build.", usageGuidelines: "Keep the caliper in its protective case and switch it off after use.", quantity: 4 },
  { category: "Power Tools", name: "Compact Orbital Sander", description: "A comfortable orbital sander for smoothing small furniture, workshop pieces, and prototypes.", usageGuidelines: "Wear a dust mask and return the tool with its dust bag attached.", quantity: 2 },
  { category: "Audio & Video", name: "Wireless Microphone Pair", description: "A pair of clip-on wireless microphones for interviews, talks, and clear workshop recordings.", usageGuidelines: "Charge both transmitters before return and keep the microphones in the case.", quantity: 2 },
];

async function main() {
  const staffEmail = process.env.SEED_STAFF_EMAIL;
  const staffPassword = process.env.SEED_STAFF_PASSWORD;
  const memberEmail = process.env.SEED_MEMBER_EMAIL;
  const memberPassword = process.env.SEED_MEMBER_PASSWORD;
  if (!staffEmail || !staffPassword || !memberEmail || !memberPassword) {
    throw new Error("Set the seed account email and password values in the environment or .env first.");
  }
  if (staffPassword.length < 8 || memberPassword.length < 8) {
    throw new Error("Demo passwords must be at least 8 characters.");
  }

  // Dynamic imports ensure .env files are loaded before db pool and auth initialize,
  // and avoid importing Next.js server-only wrappers in a standalone CLI script.
  const { createAuth } = await import("../lib/auth-core");
  const { db, pool } = await import("../lib/db/connection");
  const { categories, equipment, users } = await import("../lib/db/schema");
  const auth = createAuth(db);

  try {
    async function ensureAccount(email: string, password: string, name: string, role: "member" | "staff") {
      const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
      if (!existing[0]) {
        await auth.api.signUpEmail({ body: { name, email, password } });
      }
      await db.update(users).set({ role }).where(eq(users.email, email));
    }

    const categoryMap = new Map<string, number>();
    for (const category of sampleCategories) {
      const existing = await db.select({ id: categories.id }).from(categories).where(eq(categories.name, category.name)).limit(1);
      if (existing[0]) categoryMap.set(category.name, existing[0].id);
      else {
        const [created] = await db.insert(categories).values(category).$returningId();
        categoryMap.set(category.name, created.id);
      }
    }
    for (const item of sampleItems) {
      const existing = await db.select({ id: equipment.id }).from(equipment).where(eq(equipment.name, item.name)).limit(1);
      if (!existing[0]) await db.insert(equipment).values({ ...item, categoryId: categoryMap.get(item.category)! });
    }
    await ensureAccount(staffEmail, staffPassword, "GearNest Staff", "staff");
    await ensureAccount(memberEmail, memberPassword, "Demo Member", "member");
    console.log(`Seed complete: ${sampleCategories.length} categories, ${sampleItems.length} equipment records, staff ${staffEmail}, member ${memberEmail}.`);
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
