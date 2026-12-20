import assert from "node:assert/strict";
import { test } from "node:test";
import type { Request, Response } from "express";
import jwt from "jsonwebtoken";
import { requirePaymentAdminKey } from "./adminAuth.middleware.js";

const secret = "admin-payment-test-secret-with-sufficient-length";

const invoke = (token: string) => {
    let statusCode = 0;
    let nextCalled = false;
    const req = {
        header: (name: string) => name.toLowerCase() === "authorization"
            ? `Bearer ${token}`
            : undefined
    } as unknown as Request;
    const res = {
        status(code: number) {
            statusCode = code;
            return this;
        },
        json() {
            return this;
        }
    } as unknown as Response;
    requirePaymentAdminKey(req, res, () => { nextCalled = true; });
    return { statusCode, nextCalled };
};

test("admin middleware accepts correctly issued admin-role JWTs", () => {
    process.env.ADMIN_JWT_SECRET = secret;
    delete process.env.PAYMENT_ADMIN_API_KEY;
    const token = jwt.sign(
        { adminId: "admin-1", role: "ADMIN" },
        secret,
        {
            algorithm: "HS256",
            issuer: "parikshahub-candidate-service",
            audience: "parikshahub-admin"
        }
    );

    assert.deepEqual(invoke(token), { statusCode: 0, nextCalled: true });
});

test("admin middleware rejects tokens without the ADMIN role", () => {
    process.env.ADMIN_JWT_SECRET = secret;
    delete process.env.PAYMENT_ADMIN_API_KEY;
    const token = jwt.sign(
        { adminId: "admin-1", role: "CANDIDATE" },
        secret,
        {
            algorithm: "HS256",
            issuer: "parikshahub-candidate-service",
            audience: "parikshahub-admin"
        }
    );

    assert.deepEqual(invoke(token), { statusCode: 401, nextCalled: false });
});
