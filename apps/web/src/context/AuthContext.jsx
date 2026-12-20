import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
    loginAdmin as authenticateAdmin,
    loginCandidate,
    logoutCandidate,
    registerCandidate
} from "../services/auth.api.js";
import { onSessionExpired } from "../services/apiClient.js";
import {
    clearTokens,
    getRefreshToken,
    setAdminAccessToken,
    setTokens
} from "../utils/tokenStore.js";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);

    useEffect(() => onSessionExpired(() => setUser(null)), []);

    const login = useCallback(async (credentials) => {
        const result = await loginCandidate(credentials);
        setTokens(result.accessToken, result.refreshToken);
        setUser({ ...result.candidate, role: "CANDIDATE" });
        return result.candidate;
    }, []);

    const loginAdmin = useCallback(async (credentials) => {
        const result = await authenticateAdmin(credentials);
        setAdminAccessToken(result.accessToken);
        setUser({ ...result.admin, role: "ADMIN" });
        return result.admin;
    }, []);

    const register = useCallback((candidate) => registerCandidate(candidate), []);

    const logout = useCallback(async () => {
        const refreshToken = user?.role === "CANDIDATE" ? getRefreshToken() : null;
        try {
            await logoutCandidate(refreshToken);
        } finally {
            clearTokens();
            setUser(null);
        }
    }, [user]);

    const value = useMemo(() => ({
        user,
        isAuthenticated: Boolean(user),
        login,
        loginAdmin,
        register,
        logout
    }), [user, login, loginAdmin, register, logout]);

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) throw new Error("useAuth must be used within AuthProvider");
    return context;
};
