import { PrismaClient } from "../../node_modules/.prisma/result-client/index.js";

const prisma = new PrismaClient();

export default prisma;

export const connectResultDatabase = () => prisma.$connect();
export const disconnectResultDatabase = () => prisma.$disconnect();
