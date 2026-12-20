import assert from "node:assert/strict";
import { test } from "node:test";
import jwt from "jsonwebtoken";

process.env.JWT_SECRET = "candidate-test-secret-with-sufficient-length";
process.env.ADMIN_JWT_SECRET = "admin-test-secret-with-sufficient-length";

const { generateAdminAccessToken } = await import("./jwt.js");

test("admin access tokens carry the admin role and restricted audience", () => {
    const token = generateAdminAccessToken("admin-account-id");
    const payload = jwt.verify(
        token,
        process.env.ADMIN_JWT_SECRET as string,
        {
            algorithms: ["HS256"],
            issuer: "parikshahub-candidate-service",
            audience: "parikshahub-admin"
        }
    );

    if (typeof payload === "string") {
        throw new Error("Admin token payload must be an object");
    }
    assert.equal(payload.role, "ADMIN");
    assert.equal(payload.adminId, "admin-account-id");
});
