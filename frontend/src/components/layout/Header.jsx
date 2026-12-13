import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import {
    LogOut,
    UserCircle,
    X,
    AlertTriangle
} from 'lucide-react';

function Header() {
    const { user, logout } = useAuth();
    const [showLogoutModal, setShowLogoutModal] = useState(false);

    const fullName = `${user?.prenom || ''} ${user?.nom || ''}`.trim();

    const roleLabel = user?.role === 'super_admin'
        ? 'Super administrateur'
        : 'Utilisateur';

    const initials = `${user?.prenom?.charAt(0) || ''}${user?.nom?.charAt(0) || ''}`
        .toUpperCase();

    function handleLogout() {
        logout();
    }

    return (
        <>
            <header className="top-header">

                <div className="header-breadcrumb">
                    <span>Application</span>
                    <span className="breadcrumb-separator">/</span>
                    <strong>Radio-Diagnostic</strong>
                </div>

                <div className="header-actions">

                    <div className="user-profile">
                        <div className="user-avatar">
                            {initials || <UserCircle size={20} />}
                        </div>

                        <div className="user-info">
                            <strong>{fullName || 'Utilisateur'}</strong>
                            <span>{roleLabel}</span>
                        </div>
                    </div>

                    <button
                        className="icon-button"
                        onClick={() => setShowLogoutModal(true)}
                        title="Se déconnecter"
                        aria-label="Se déconnecter"
                    >
                        <LogOut size={19} />
                    </button>

                </div>

            </header>

            {showLogoutModal && (
                <div
                    className="logout-modal-overlay"
                    onClick={() => setShowLogoutModal(false)}
                >
                    <div
                        className="logout-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="logout-modal-title"
                        onClick={(event) => event.stopPropagation()}
                    >

                        <button
                            className="logout-modal-close"
                            onClick={() => setShowLogoutModal(false)}
                            aria-label="Fermer"
                        >
                            <X size={19} />
                        </button>

                        <div className="logout-modal-icon">
                            <AlertTriangle size={30} />
                        </div>

                        <h2 id="logout-modal-title">
                            Déconnexion
                        </h2>

                        <p>
                            Voulez-vous vraiment vous déconnecter de votre
                            espace Radio-Diagnostic ?
                        </p>

                        <div className="logout-modal-actions">

                            <button
                                className="logout-cancel-button"
                                onClick={() => setShowLogoutModal(false)}
                            >
                                Annuler
                            </button>

                            <button
                                className="logout-confirm-button"
                                onClick={handleLogout}
                            >
                                <LogOut size={17} />
                                Se déconnecter
                            </button>

                        </div>

                    </div>
                </div>
            )}
        </>
    );
}

export default Header;