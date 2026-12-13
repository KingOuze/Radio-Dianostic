import { useEffect, useMemo, useState } from 'react';

import {
    Users,
    Plus,
    Search,
    Pencil,
    Power,
    X,
    ShieldCheck,
    UserRound,
    RefreshCw,
    AlertCircle,
    CheckCircle2
} from 'lucide-react';

import {
    getUsers,
    createUser,
    updateUser,
    updateUserStatus
} from '../services/api';

import '../styles/userManagement.css';

function UserManagement() {
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [search, setSearch] = useState('');

    const [modalOpen, setModalOpen] = useState(false);
    const [editingUser, setEditingUser] = useState(null);

    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    const [formData, setFormData] = useState({
        nom: '',
        prenom: '',
        email: '',
        password: '',
        role: 'user'
    });

    // Récupération des utilisateurs
    async function loadUsers() {
        try {
            setLoading(true);
            setError('');

            const response = await getUsers();

            setUsers(response.users || []);
        } catch (err) {
            setError(err.message || 'Impossible de charger les utilisateurs.');
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        loadUsers();
    }, []);

    // Recherche locale
    const filteredUsers = useMemo(() => {
        const query = search.trim().toLowerCase();

        if (!query) return users;

        return users.filter((user) => {
            const fullName = `${user.prenom} ${user.nom}`.toLowerCase();

            return (
                fullName.includes(query) ||
                user.email.toLowerCase().includes(query) ||
                user.role.toLowerCase().includes(query)
            );
        });
    }, [users, search]);

    // Ouverture du formulaire de création
    function openCreateModal() {
        setEditingUser(null);

        setFormData({
            nom: '',
            prenom: '',
            email: '',
            password: '',
            role: 'user'
        });

        setError('');
        setModalOpen(true);
    }

    // Ouverture du formulaire de modification
    function openEditModal(user) {
        setEditingUser(user);

        setFormData({
            nom: user.nom,
            prenom: user.prenom,
            email: user.email,
            password: '',
            role: user.role
        });

        setError('');
        setModalOpen(true);
    }

    function closeModal() {
        if (saving) return;

        setModalOpen(false);
        setEditingUser(null);
        setError('');
    }

    function handleChange(event) {
        const { name, value } = event.target;

        setFormData((previous) => ({
            ...previous,
            [name]: value
        }));
    }

    // Création ou modification
    async function handleSubmit(event) {
        event.preventDefault();

        setError('');
        setSuccess('');

        if (
            !formData.nom.trim() ||
            !formData.prenom.trim() ||
            !formData.email.trim()
        ) {
            setError('Veuillez remplir tous les champs obligatoires.');
            return;
        }

        if (!editingUser && formData.password.length < 8) {
            setError('Le mot de passe doit contenir au moins 8 caractères.');
            return;
        }

        if (
            editingUser &&
            formData.password &&
            formData.password.length < 8
        ) {
            setError('Le nouveau mot de passe doit contenir au moins 8 caractères.');
            return;
        }

        const data = {
            nom: formData.nom.trim(),
            prenom: formData.prenom.trim(),
            email: formData.email.trim(),
            role: formData.role
        };

        if (formData.password) {
            data.password = formData.password;
        }

        try {
            setSaving(true);

            if (editingUser) {
                await updateUser(editingUser.id, data);
                setSuccess('Utilisateur modifié avec succès.');
            } else {
                await createUser(data);
                setSuccess('Utilisateur créé avec succès.');
            }

            setModalOpen(false);
            setEditingUser(null);

            await loadUsers();
        } catch (err) {
            setError(err.message || 'Une erreur est survenue.');
        } finally {
            setSaving(false);
        }
    }

    // Activation / désactivation
    async function handleStatusChange(user) {
        const action = user.isActive ? 'désactiver' : 'activer';

        const confirmed = window.confirm(
            `Voulez-vous vraiment ${action} le compte de ${user.prenom} ${user.nom} ?`
        );

        if (!confirmed) return;

        setError('');
        setSuccess('');

        try {
            const response = await updateUserStatus(
                user.id,
                !user.isActive
            );

            setSuccess(response.message);
            await loadUsers();
        } catch (err) {
            setError(err.message || 'Impossible de modifier le statut du compte.');
        }
    }

    function formatDate(date) {
        if (!date) return '—';

        return new Date(date).toLocaleDateString('fr-FR', {
            day: '2-digit',
            month: 'long',
            year: 'numeric'
        });
    }

    return (
        <div className="page-container user-management-page">

            {/* En-tête */}
            <div className="user-management-header">
                <div>
                    <h1>Gestion des utilisateurs</h1>
                    <p>
                        Gérez les comptes et les droits d'accès à la plateforme.
                    </p>
                </div>

                <button
                    className="user-primary-button"
                    onClick={openCreateModal}
                >
                    <Plus size={18} />
                    Ajouter un utilisateur
                </button>
            </div>

            {/* Messages */}
            {error && !modalOpen && (
                <div className="user-alert user-alert-error">
                    <AlertCircle size={18} />
                    <span>{error}</span>
                    <button onClick={() => setError('')}>
                        <X size={16} />
                    </button>
                </div>
            )}

            {success && (
                <div className="user-alert user-alert-success">
                    <CheckCircle2 size={18} />
                    <span>{success}</span>
                    <button onClick={() => setSuccess('')}>
                        <X size={16} />
                    </button>
                </div>
            )}

            {/* Statistiques */}
            <div className="user-stats-grid">
                <div className="user-stat-card">
                    <div className="user-stat-icon">
                        <Users size={22} />
                    </div>

                    <div>
                        <span>Total des utilisateurs</span>
                        <strong>{users.length}</strong>
                    </div>
                </div>

                <div className="user-stat-card">
                    <div className="user-stat-icon active">
                        <CheckCircle2 size={22} />
                    </div>

                    <div>
                        <span>Comptes actifs</span>
                        <strong>
                            {users.filter((user) => user.isActive).length}
                        </strong>
                    </div>
                </div>

                <div className="user-stat-card">
                    <div className="user-stat-icon admin">
                        <ShieldCheck size={22} />
                    </div>

                    <div>
                        <span>Super administrateurs</span>
                        <strong>
                            {users.filter(
                                (user) => user.role === 'super_admin'
                            ).length}
                        </strong>
                    </div>
                </div>
            </div>

            {/* Tableau */}
            <div className="user-table-card">

                <div className="user-table-toolbar">
                    <div>
                        <h2>Liste des utilisateurs</h2>
                        <p>
                            {filteredUsers.length} utilisateur(s) affiché(s)
                        </p>
                    </div>

                    <div className="user-search-box">
                        <Search size={18} />

                        <input
                            type="text"
                            placeholder="Rechercher un utilisateur..."
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                        />

                        {search && (
                            <button onClick={() => setSearch('')}>
                                <X size={15} />
                            </button>
                        )}
                    </div>

                    <button
                        className="user-refresh-button"
                        onClick={loadUsers}
                        title="Actualiser"
                    >
                        <RefreshCw size={17} />
                    </button>
                </div>

                {loading ? (
                    <div className="user-loading">
                        <RefreshCw size={24} className="user-spinner" />
                        <span>Chargement des utilisateurs...</span>
                    </div>
                ) : filteredUsers.length === 0 ? (
                    <div className="user-empty-state">
                        <Users size={38} />

                        <h3>Aucun utilisateur trouvé</h3>

                        <p>
                            {search
                                ? 'Aucun résultat ne correspond à votre recherche.'
                                : 'Aucun autre utilisateur enregistré.'}
                        </p>
                    </div>
                ) : (
                    <div className="user-table-wrapper">
                        <table className="user-table">
                            <thead>
                                <tr>
                                    <th>Utilisateur</th>
                                    <th>Email</th>
                                    <th>Rôle</th>
                                    <th>Statut</th>
                                    <th>Date de création</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>

                            <tbody>
                                {filteredUsers.map((user) => (
                                    <tr key={user.id}>
                                        <td>
                                            <div className="user-identity">
                                                <div className="user-avatar">
                                                    {user.prenom?.charAt(0)}
                                                    {user.nom?.charAt(0)}
                                                </div>

                                                <div>
                                                    <strong>
                                                        {user.prenom} {user.nom}
                                                    </strong>
                                                    <span>
                                                        ID : {user.id}
                                                    </span>
                                                </div>
                                            </div>
                                        </td>

                                        <td>{user.email}</td>

                                        <td>
                                            <span
                                                className={`user-role-badge ${user.role === 'super_admin'
                                                        ? 'role-admin'
                                                        : 'role-user'
                                                    }`}
                                            >
                                                {user.role === 'super_admin'
                                                    ? 'Super administrateur'
                                                    : 'Utilisateur'}
                                            </span>
                                        </td>

                                        <td>
                                            <span
                                                className={`user-status-badge ${user.isActive
                                                        ? 'status-active'
                                                        : 'status-inactive'
                                                    }`}
                                            >
                                                <span className="status-dot" />
                                                {user.isActive
                                                    ? 'Actif'
                                                    : 'Inactif'}
                                            </span>
                                        </td>

                                        <td>{formatDate(user.createdAt)}</td>

                                        <td>
                                            <div className="user-actions">
                                                <button
                                                    className="user-action-button edit"
                                                    title="Modifier"
                                                    onClick={() => openEditModal(user)}
                                                >
                                                    <Pencil size={16} />
                                                </button>

                                                <button
                                                    className={`user-action-button ${user.isActive
                                                            ? 'deactivate'
                                                            : 'activate'
                                                        }`}
                                                    title={
                                                        user.isActive
                                                            ? 'Désactiver'
                                                            : 'Activer'
                                                    }
                                                    onClick={() =>
                                                        handleStatusChange(user)
                                                    }
                                                >
                                                    <Power size={16} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Fenêtre modale d'ajout / modification */}
            {modalOpen && (
                <div
                    className="user-modal-overlay"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) {
                            closeModal();
                        }
                    }}
                >
                    <div className="user-modal">

                        <div className="user-modal-header">
                            <div>
                                <div className="user-modal-icon">
                                    {editingUser
                                        ? <Pencil size={20} />
                                        : <UserRound size={20} />}
                                </div>

                                <div>
                                    <h2>
                                        {editingUser
                                            ? 'Modifier un utilisateur'
                                            : 'Ajouter un utilisateur'}
                                    </h2>

                                    <p>
                                        {editingUser
                                            ? 'Modifiez les informations du compte.'
                                            : 'Renseignez les informations du nouveau compte.'}
                                    </p>
                                </div>
                            </div>

                            <button
                                className="user-modal-close"
                                onClick={closeModal}
                                disabled={saving}
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit}>
                            <div className="user-modal-body">

                                {error && (
                                    <div className="user-alert user-alert-error">
                                        <AlertCircle size={18} />
                                        <span>{error}</span>
                                    </div>
                                )}

                                <div className="user-form-row">
                                    <div className="user-form-group">
                                        <label htmlFor="nom">Nom *</label>

                                        <input
                                            id="nom"
                                            name="nom"
                                            type="text"
                                            value={formData.nom}
                                            onChange={handleChange}
                                            placeholder="Nom"
                                            required
                                        />
                                    </div>

                                    <div className="user-form-group">
                                        <label htmlFor="prenom">Prénom *</label>

                                        <input
                                            id="prenom"
                                            name="prenom"
                                            type="text"
                                            value={formData.prenom}
                                            onChange={handleChange}
                                            placeholder="Prénom"
                                            required
                                        />
                                    </div>
                                </div>

                                <div className="user-form-group">
                                    <label htmlFor="email">Adresse email *</label>

                                    <input
                                        id="email"
                                        name="email"
                                        type="email"
                                        value={formData.email}
                                        onChange={handleChange}
                                        placeholder="exemple@email.com"
                                        required
                                    />
                                </div>

                                <div className="user-form-group">
                                    <label htmlFor="role">Rôle *</label>

                                    <select
                                        id="role"
                                        name="role"
                                        value={formData.role}
                                        onChange={handleChange}
                                    >
                                        <option value="user">
                                            Utilisateur
                                        </option>

                                        <option value="super_admin">
                                            Super administrateur
                                        </option>
                                    </select>
                                </div>

                                <div className="user-form-group">
                                    <label htmlFor="password">
                                        {editingUser
                                            ? 'Nouveau mot de passe'
                                            : 'Mot de passe *'}
                                    </label>

                                    <input
                                        id="password"
                                        name="password"
                                        type="password"
                                        value={formData.password}
                                        onChange={handleChange}
                                        placeholder={
                                            editingUser
                                                ? 'Laisser vide pour conserver le mot de passe'
                                                : 'Minimum 8 caractères'
                                        }
                                        required={!editingUser}
                                        minLength={8}
                                    />

                                    {editingUser && (
                                        <small>
                                            Laissez ce champ vide si vous ne
                                            souhaitez pas modifier le mot de passe.
                                        </small>
                                    )}
                                </div>
                            </div>

                            <div className="user-modal-footer">
                                <button
                                    type="button"
                                    className="user-cancel-button"
                                    onClick={closeModal}
                                    disabled={saving}
                                >
                                    Annuler
                                </button>

                                <button
                                    type="submit"
                                    className="user-primary-button"
                                    disabled={saving}
                                >
                                    {saving
                                        ? 'Enregistrement...'
                                        : editingUser
                                            ? 'Enregistrer les modifications'
                                            : 'Créer le compte'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

export default UserManagement;