import { clients } from "./apiClient.js";

export const getMyPaymentHistory = async ({ page = 1, limit = 20 } = {}) => {
    const response = await clients.payment.get("/api/payments", {
        params: { page, limit }
    });
    return response.data.data;
};

export const getMyFeeWaivers = async () => {
    const response = await clients.payment.get("/api/payments/fee-waivers");
    return response.data.data;
};

export const getMyPaymentStatus = async (paymentId) => {
    const response = await clients.payment.get(
        `/api/payments/${encodeURIComponent(paymentId)}/status`
    );
    return response.data.data;
};

export const applyForFeeWaiver = async ({ applicationId, reason }) => {
    const response = await clients.payment.post("/api/payments/fee-waivers", {
        applicationId,
        ...(reason ? { reason } : {})
    });
    return response.data.data;
};

export const createPaymentRecord = async (payment) => {
    const response = await clients.payment.post("/api/payments", payment);
    return response.data.data;
};

export const reviewFeeWaiver = async (waiverId, decision) => {
    const response = await clients.payment.patch(
        `/api/payments/fee-waivers/${encodeURIComponent(waiverId)}`,
        decision
    );
    return response.data.data;
};

export const createRefund = async (refund) => {
    const response = await clients.payment.post("/api/payments/refunds", refund);
    return response.data.data;
};
