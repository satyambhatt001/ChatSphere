import axios from "axios";

const axiosInstance = axios.create({
    baseURL: import.meta.env.VITE_API_URL,
});

// Read the token on every request, so a token saved after login/register
// is used immediately (previously it was read only once at page load).
axiosInstance.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

// If the server says the session is over (logged out elsewhere, expired, or the
// account was deleted), clear it and go to the login page instead of showing empty screens.
axiosInstance.interceptors.response.use(
    (response) => response,
    (error) => {
        const status = error.response?.status;
        const url = error.config?.url || '';
        const isAuthCall = url.startsWith('/auth/');
        if (status === 401 && !isAuthCall && localStorage.getItem('token')) {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            if (!window.location.pathname.startsWith('/login')) window.location.assign('/login');
        }
        return Promise.reject(error);
    }
);

export default axiosInstance;
