import {
    createContext,
    useContext,
    useEffect,
    useState
} from 'react';

import { API_URL } from '../services/api';

const AuthContext = createContext(null);

const TOKEN_KEY = 'radio_diagnostic_token';

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [token, setToken] = useState(
        () => sessionStorage.getItem(TOKEN_KEY)
    );
    const [loading, setLoading] = useState(true);

    // Vérifier la session au démarrage.
    useEffect(() => {
        async function verifySession() {
            if (!token) {
                setLoading(false);
                return;
            }

            try {
                const response = await fetch(`${API_URL}/auth/me`, {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                });

                if (!response.ok) {
                    throw new Error('Session invalide.');
                }

                const data = await response.json();
                setUser(data.user);

            } catch (error) {
                sessionStorage.removeItem(TOKEN_KEY);
                setToken(null);
                setUser(null);

            } finally {
                setLoading(false);
            }
        }

        verifySession();
    }, []);

    // Connexion.
    async function login(email, password) {
        const response = await fetch(`${API_URL}/auth/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ email, password })
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(
                data.message || 'Échec de la connexion.'
            );
        }

        sessionStorage.setItem(TOKEN_KEY, data.token);

        setToken(data.token);
        setUser(data.user);

        return data.user;
    }

    // Déconnexion.
    function logout() {
        sessionStorage.removeItem(TOKEN_KEY);
        setToken(null);
        setUser(null);
    }

    return (
        <AuthContext.Provider
            value={{
                user,
                token,
                loading,
                isAuthenticated: Boolean(user && token),
                login,
                logout
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

// Hook pour accéder à l'authentification.
export function useAuth() {
    const context = useContext(AuthContext);

    if (!context) {
        throw new Error(
            'useAuth doit être utilisé dans un AuthProvider.'
        );
    }

    return context;
}