import React, { createContext, useState } from 'react';

export const UserContext = createContext();

function loadStoredUser() {
    try {
        const raw = localStorage.getItem('user');
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

export const UserProvider = ({ children }) => {
    const [ user, setUserState ] = useState(loadStoredUser);

    // Keep the logged-in user in localStorage so a page refresh doesn't log you out.
    const setUser = (newUser) => {
        setUserState(newUser);
        try {
            if (newUser) localStorage.setItem('user', JSON.stringify(newUser));
            else localStorage.removeItem('user');
        } catch { /* storage unavailable */ }
    };

    return (
        <UserContext.Provider value={{ user, setUser }}>
            {children}
        </UserContext.Provider>
    );
};
