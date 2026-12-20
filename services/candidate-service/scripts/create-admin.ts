import "dotenv/config";
import bcrypt from "bcryptjs";
import prisma from "../src/config/database.js";

const createAdmin = async () => {
    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const fullName = process.env.ADMIN_NAME?.trim();
    const password = process.env.ADMIN_PASSWORD;

    if (!email || !fullName || !password) {
        throw new Error("ADMIN_EMAIL, ADMIN_NAME, and ADMIN_PASSWORD are required");
    }
    if (password.length < 12) {
        throw new Error("ADMIN_PASSWORD must contain at least 12 characters");
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const admin = await prisma.adminAccount.create({
        data: { email, fullName, passwordHash },
        select: { id: true, email: true, fullName: true }
    });
    console.log(`Created admin account ${admin.email} (${admin.id}).`);
};

createAdmin()
    .catch((error: unknown) => {
        console.error("Admin account creation failed:", error);
        process.exitCode = 1;
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
