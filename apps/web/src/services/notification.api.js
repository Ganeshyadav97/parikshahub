import { clients } from "./apiClient.js";

export const getMyNotifications = async (candidateId) => {
    const response = await clients.notification.get(
        `/api/notifications/${encodeURIComponent(candidateId)}`
    );
    return response.data.data;
};

export const getMyNotificationStatuses = async (candidateId) => {
    const response = await clients.notification.get(
        `/api/notifications/${encodeURIComponent(candidateId)}/status`
    );
    return response.data.data;
};
