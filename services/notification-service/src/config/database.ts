import { PrismaClient } from "../../node_modules/.prisma/notification-client/index.js";

const prisma = new PrismaClient();

export default prisma;

export const connectNotificationDatabase = () => prisma.$connect();
export const disconnectNotificationDatabase = () => prisma.$disconnect();
