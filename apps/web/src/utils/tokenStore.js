let accessToken = null;
let refreshToken = null;
let adminAccessToken = null;

export const getAccessToken = () => accessToken;
export const getRefreshToken = () => refreshToken;
export const getAdminAccessToken = () => adminAccessToken;

export const setTokens = (nextAccessToken, nextRefreshToken) => {
    accessToken = nextAccessToken;
    refreshToken = nextRefreshToken;
    adminAccessToken = null;
};

export const setAdminAccessToken = (token) => {
    accessToken = null;
    refreshToken = null;
    adminAccessToken = token;
};

export const clearAdminAccessToken = () => {
    adminAccessToken = null;
};

export const clearTokens = () => {
    accessToken = null;
    refreshToken = null;
    adminAccessToken = null;
};
