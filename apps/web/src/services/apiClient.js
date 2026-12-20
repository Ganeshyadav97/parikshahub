import axios from "axios";
import {
    clearAdminAccessToken,
    clearTokens,
    getAccessToken,
    getAdminAccessToken,
    getRefreshToken,
    setTokens
} from "../utils/tokenStore.js";

const apiBase = (name, fallback) =>
    (import.meta.env[name] || fallback).replace(/\/+$/, "");

export const API_BASES = {
    candidate: apiBase("VITE_CANDIDATE_API_URL", "http://localhost:5000"),
    payment: apiBase("VITE_PAYMENT_API_URL", "http://localhost:5002"),
    allocation: apiBase("VITE_ALLOCATION_API_URL", "http://localhost:5003"),
    exam: apiBase("VITE_EXAM_API_URL", "http://localhost:5004"),
    evaluation: apiBase("VITE_EVALUATION_API_URL", "http://localhost:5005"),
    result: apiBase("VITE_RESULT_API_URL", "http://localhost:5006"),
    admitCard: apiBase("VITE_ADMIT_CARD_API_URL", "http://localhost:5007"),
    notification: apiBase("VITE_NOTIFICATION_API_URL", "http://localhost:5008")
};

const createClient = (baseURL) => axios.create({
    baseURL,
    timeout: 15000,
    headers: { Accept: "application/json" }
});

export const clients = {
    candidatePublic: createClient(API_BASES.candidate),
    candidate: createClient(API_BASES.candidate),
    payment: createClient(API_BASES.payment),
    allocation: createClient(API_BASES.allocation),
    exam: createClient(API_BASES.exam),
    evaluation: createClient(API_BASES.evaluation),
    result: createClient(API_BASES.result),
    admitCard: createClient(API_BASES.admitCard),
    notification: createClient(API_BASES.notification)
};

let refreshRequest;
let sessionExpiredHandler;

export const onSessionExpired = (handler) => {
    sessionExpiredHandler = handler;
    return () => {
        if (sessionExpiredHandler === handler) sessionExpiredHandler = undefined;
    };
};

const expireSession = () => {
    clearTokens();
    sessionExpiredHandler?.();
};

const refreshAccessToken = async () => {
    const refreshToken = getRefreshToken();
    if (!refreshToken) throw new Error("Session expired. Please sign in again.");
    if (!refreshRequest) {
        refreshRequest = axios.post(
            `${API_BASES.candidate}/api/auth/refresh`,
            { refreshToken },
            { timeout: 15000, headers: { Accept: "application/json" } }
        ).then((response) => {
            const tokens = response.data?.data;
            if (!tokens?.accessToken || !tokens?.refreshToken) {
                throw new Error("The authentication service returned an invalid refresh response.");
            }
            setTokens(tokens.accessToken, tokens.refreshToken);
            return tokens.accessToken;
        }).finally(() => {
            refreshRequest = undefined;
        });
    }
    return refreshRequest;
};

const attachCandidateAuthentication = (client) => {
    client.interceptors.request.use((config) => {
        const token = getAdminAccessToken() || getAccessToken();
        if (token) config.headers.Authorization = `Bearer ${token}`;
        return config;
    });

    client.interceptors.response.use(
        (response) => response,
        async (error) => {
            const original = error.config;
            const isAuthEndpoint = original?.url?.includes("/api/auth/");
            if (getAdminAccessToken()) {
                if (error.response?.status === 401) {
                    clearAdminAccessToken();
                    sessionExpiredHandler?.();
                }
                return Promise.reject(error);
            }
            if (
                error.response?.status !== 401 ||
                !original ||
                original._candidateRetry ||
                isAuthEndpoint
            ) {
                return Promise.reject(error);
            }
            original._candidateRetry = true;
            try {
                const accessToken = await refreshAccessToken();
                original.headers.Authorization = `Bearer ${accessToken}`;
                return client(original);
            } catch (refreshError) {
                expireSession();
                return Promise.reject(refreshError);
            }
        }
    );
};

Object.entries(clients).forEach(([name, client]) => {
    if (name !== "candidatePublic") attachCandidateAuthentication(client);
});

export const getApiErrorMessage = (error, fallback = "The request could not be completed.") => {
    if (error?.code === "ECONNABORTED") {
        return "The service took too long to respond. Please try again.";
    }
    if (!error?.response) {
        return "The service is unreachable. Check the service URL and try again.";
    }
    const message = error.response.data?.message;
    return typeof message === "string" && message.trim()
        ? message
        : fallback;
};
