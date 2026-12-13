import { useEffect, useState } from 'react';

import {
    BookOpen,
    Search,
    Plus,
    Edit3,
    Trash2,
    RefreshCw,
    AlertCircle,
    FileText,
    Layers,
    X,
    Save
} from 'lucide-react';

import {
    getMedicalDescriptions,
    createMedicalDescription,
    updateMedicalDescription,
    deleteMedicalDescription
} from '../services/api';
import { MEDICAL_CATEGORIES } from '../constants/medicalCategories';

function MedicalLibrary() {
    const [descriptions, setDescriptions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [search, setSearch] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('');

    const [showForm, setShowForm] = useState(false);
    const [editingDescription, setEditingDescription] = useState(null);
    const [saving, setSaving] = useState(false);
    const [deletingId, setDeletingId] = useState(null);
    const [descriptionToDelete, setDescriptionToDelete] = useState(null);

    const [form, setForm] = useState({
        title: '',
        content: '',
        category: ''
    });

    async function loadDescriptions() {
        try {
            setLoading(true);
            setError('');

            const data = await getMedicalDescriptions(
                search,
                categoryFilter
            );

            setDescriptions(data.descriptions || []);

        } catch (err) {
            setError(
                err.message || 'Impossible de charger la bibliothèque médicale.'
            );
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        loadDescriptions();
    }, [search, categoryFilter]);

    function openCreateForm() {
        setEditingDescription(null);

        setForm({
            title: '',
            content: '',
            category: ''
        });

        setError('');
        setShowForm(true);
    }

    function openEditForm(item) {
        setEditingDescription(item);

        setForm({
            title: item.title || '',
            content: item.content || '',
            category: item.category || ''
        });

        setError('');
        setShowForm(true);
    }

    function closeForm() {
        setShowForm(false);
        setEditingDescription(null);

        setForm({
            title: '',
            content: '',
            category: ''
        });
    }

    function handleFormChange(event) {
        const { name, value } = event.target;

        setForm((previous) => ({
            ...previous,
            [name]: value
        }));
    }

    async function handleSubmit(event) {
        event.preventDefault();

        if (
            !form.title.trim() ||
            !form.content.trim() ||
            !form.category.trim()
        ) {
            setError('Tous les champs sont obligatoires.');
            return;
        }

        try {
            setSaving(true);
            setError('');

            const descriptionData = {
                title: form.title.trim(),
                content: form.content.trim(),
                category: form.category.trim()
            };

            if (editingDescription) {
                await updateMedicalDescription(
                    editingDescription.id,
                    descriptionData
                );
            } else {
                await createMedicalDescription(descriptionData);
            }

            closeForm();
            await loadDescriptions();

        } catch (err) {
            setError(
                err.message || 'Impossible d’enregistrer la description.'
            );
        } finally {
            setSaving(false);
        }
    }

    async function handleDelete() {
        if (!descriptionToDelete) return;

        const item = descriptionToDelete;

        try {
            setDeletingId(item.id);
            setError('');

            await deleteMedicalDescription(item.id);

            setDescriptions((previous) =>
                previous.filter((description) => description.id !== item.id)
            );

            setDescriptionToDelete(null);

        } catch (err) {
            setError(
                err.message || 'Impossible de supprimer cette description.'
            );
        } finally {
            setDeletingId(null);
        }
    }
    const categoryCount = new Set(
        descriptions.map((item) => item.category)
    ).size;

    return (
        <div className="experimental-cases-page medical-library-page">

            {/* EN-TÊTE */}

            <section className="experimental-welcome">

                <div>
                    <span className="welcome-label">
                        GESTION DES RESSOURCES MÉDICALES
                    </span>

                    <h1>Bibliothèque médicale</h1>

                    <p>
                        Centralisez et gérez les descriptions médicales
                        utilisées lors des analyses radiographiques.
                    </p>
                </div>

                <div className="experimental-welcome-icon">
                    <BookOpen size={30} />
                </div>

            </section>

            {/* STATISTIQUES */}

            <section className="experimental-stats">

                <div className="experimental-stat-card">
                    <div className="experimental-stat-icon blue">
                        <FileText size={20} />
                    </div>

                    <div>
                        <span>Descriptions affichées</span>
                        <h2>{descriptions.length}</h2>
                    </div>
                </div>

                <div className="experimental-stat-card">
                    <div className="experimental-stat-icon turquoise">
                        <Layers size={20} />
                    </div>

                    <div>
                        <span>Catégories affichées</span>
                        <h2>{categoryCount}</h2>
                    </div>
                </div>

                <div className="experimental-stat-card">
                    <div className="experimental-stat-icon orange">
                        <BookOpen size={20} />
                    </div>

                    <div>
                        <span>Bibliothèque commune</span>
                        <h2>Partagée</h2>
                    </div>
                </div>

            </section>

            {/* PANNEAU PRINCIPAL */}

            <section className="experimental-panel">

                <div className="experimental-panel-heading">

                    <div>
                        <h2>Descriptions enregistrées</h2>

                        <p>
                            Consultez, recherchez et gérez vos descriptions médicales.
                        </p>
                    </div>

                    <button
                        className="history-refresh-button"
                        onClick={loadDescriptions}
                        disabled={loading}
                    >
                        <RefreshCw
                            size={16}
                            className={loading ? 'spin' : ''}
                        />
                        Actualiser
                    </button>

                </div>

                {/* BARRE DE RECHERCHE */}

                <div className="experimental-toolbar">

                    <div className="history-search">
                        <Search size={17} />

                        <input
                            type="text"
                            placeholder="Rechercher une description..."
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                        />
                    </div>

                    <select
                        className="medical-category-filter"
                        value={categoryFilter}
                        onChange={(event) => setCategoryFilter(event.target.value)}
                    >
                        <option value="">Toutes les catégories</option>

                        {MEDICAL_CATEGORIES.map((category) => (
                            <option key={category} value={category}>
                                {category}
                            </option>
                        ))}
                    </select>

                    <button
                        className="primary-button experimental-create-button"
                        onClick={openCreateForm}
                    >
                        <Plus size={17} />
                        Ajouter
                    </button>

                </div>

                {error && (
                    <div className="history-error">
                        <AlertCircle size={18} />
                        <span>{error}</span>
                    </div>
                )}

                {/* MODAL AJOUT / MODIFICATION */}

                {showForm && (
                    <div
                        className="medical-modal-overlay"
                        onClick={(event) => {
                            if (event.target === event.currentTarget && !saving) {
                                closeForm();
                            }
                        }}
                    >
                        <div
                            className="medical-modal"
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="medical-modal-title"
                        >
                            <form onSubmit={handleSubmit}>

                                <div className="medical-modal-header">
                                    <div>
                                        <span className="medical-modal-icon">
                                            <BookOpen size={20} />
                                        </span>

                                        <div>
                                            <h2 id="medical-modal-title">
                                                {editingDescription
                                                    ? 'Modifier la description'
                                                    : 'Nouvelle description médicale'}
                                            </h2>

                                            <p>
                                                Renseignez les informations de la description en anglais.
                                            </p>
                                        </div>
                                    </div>

                                    <button
                                        type="button"
                                        className="medical-modal-close"
                                        onClick={closeForm}
                                        disabled={saving}
                                        aria-label="Fermer"
                                    >
                                        <X size={20} />
                                    </button>
                                </div>

                                <div className="medical-modal-body">

                                    {error && (
                                        <div className="history-error">
                                            <AlertCircle size={18} />
                                            <span>{error}</span>
                                        </div>
                                    )}

                                    <div className="experimental-form-field">
                                        <label htmlFor="medical-title">
                                            Titre *
                                        </label>

                                        <input
                                            id="medical-title"
                                            type="text"
                                            name="title"
                                            placeholder="Ex: Normal Chest Radiograph"
                                            value={form.title}
                                            onChange={handleFormChange}
                                            maxLength={255}
                                            required
                                        />
                                    </div>

                                    <div className="experimental-form-field">
                                        <label htmlFor="medical-category">
                                            Catégorie *
                                        </label>

                                        <select
                                            id="medical-category"
                                            name="category"
                                            value={form.category}
                                            onChange={handleFormChange}
                                            required
                                        >
                                            <option value="">
                                                Sélectionner une catégorie
                                            </option>

                                            {MEDICAL_CATEGORIES.map((category) => (
                                                <option key={category} value={category}>
                                                    {category}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="experimental-form-field">
                                        <label htmlFor="medical-content">
                                            Contenu de la description *
                                        </label>

                                        <textarea
                                            id="medical-content"
                                            name="content"
                                            placeholder="Enter the medical description in English..."
                                            value={form.content}
                                            onChange={handleFormChange}
                                            rows={5}
                                            required
                                        />
                                    </div>

                                </div>

                                <div className="medical-modal-footer">

                                    <button
                                        type="button"
                                        className="experimental-cancel-button"
                                        onClick={closeForm}
                                        disabled={saving}
                                    >
                                        Annuler
                                    </button>

                                    <button
                                        type="submit"
                                        className="primary-button"
                                        disabled={saving}
                                    >
                                        {saving ? (
                                            <>
                                                <RefreshCw size={16} className="spin" />
                                                Enregistrement...
                                            </>
                                        ) : (
                                            <>
                                                <Save size={16} />
                                                {editingDescription
                                                    ? 'Enregistrer les modifications'
                                                    : 'Ajouter la description'}
                                            </>
                                        )}
                                    </button>

                                </div>

                            </form>
                        </div>
                    </div>
                )}

                {/* LISTE DESCRIPTIONS */}

                {loading ? (

                    <div className="history-loading">
                        <RefreshCw size={25} className="spin" />
                        <p>Chargement de la bibliothèque médicale...</p>
                    </div>

                ) : descriptions.length === 0 ? (

                    <div className="history-empty">

                        <div className="history-empty-icon">
                            <BookOpen size={30} />
                        </div>

                        <h3>
                            {search || categoryFilter
                                ? 'Aucune description trouvée'
                                : 'Bibliothèque vide'}
                        </h3>

                        <p>
                            {search || categoryFilter
                                ? 'Essayez une autre recherche ou une autre catégorie.'
                                : 'Ajoutez votre première description médicale.'}
                        </p>

                        {!search && !categoryFilter && (
                            <button
                                className="primary-button"
                                onClick={openCreateForm}
                            >
                                <Plus size={17} />
                                Ajouter une description
                            </button>
                        )}

                    </div>

                ) : (

                    <div className="experimental-grid">

                        {descriptions.map((item) => (

                            <article
                                className="experimental-card medical-description-card"
                                key={item.id}
                            >

                                <div className="experimental-card-top">

                                    <span className="experimental-case-code">
                                        #{item.id}
                                    </span>

                                    <span className="medical-category-badge">
                                        {item.category}
                                    </span>

                                </div>

                                <div className="experimental-card-content">

                                    <h3 title={item.title}>
                                        {item.title}
                                    </h3>

                                    <p className="medical-description-content">
                                        {item.content}
                                    </p>

                                </div>

                                <div className="experimental-card-actions">

                                    <button
                                        className="experimental-icon-button"
                                        onClick={() => openEditForm(item)}
                                        title="Modifier"
                                    >
                                        <Edit3 size={16} />
                                    </button>

                                    <button
                                        className="history-delete-button"
                                        onClick={() => setDescriptionToDelete(item)}
                                        disabled={deletingId === item.id}
                                        title="Supprimer"
                                    >
                                        {deletingId === item.id ? (
                                            <RefreshCw size={16} className="spin" />
                                        ) : (
                                            <Trash2 size={16} />
                                        )}
                                    </button>

                                </div>

                            </article>

                        ))}

                    </div>

                )}
                {descriptionToDelete && (
                    <div
                        className="medical-modal-overlay"
                        onClick={(event) => {
                            if (
                                event.target === event.currentTarget &&
                                deletingId !== descriptionToDelete.id
                            ) {
                                setDescriptionToDelete(null);
                            }
                        }}
                    >
                        <div
                            className="medical-modal medical-delete-modal"
                            role="alertdialog"
                            aria-modal="true"
                            aria-labelledby="delete-modal-title"
                        >
                            <div className="medical-modal-header">
                                <div className="medical-modal-icon">
                                    <Trash2 size={22} />
                                </div>

                                <button
                                    type="button"
                                    className="medical-modal-close"
                                    onClick={() => setDescriptionToDelete(null)}
                                    disabled={deletingId === descriptionToDelete.id}
                                    title="Fermer"
                                >
                                    <X size={20} />
                                </button>
                            </div>

                            <div className="medical-modal-body">
                                <h2 id="delete-modal-title">
                                    Confirmer la suppression
                                </h2>

                                <p>
                                    Voulez-vous vraiment supprimer la description
                                    <strong> « {descriptionToDelete.title} » </strong> ?
                                </p>

                                <p className="medical-delete-warning">
                                    Les analyses déjà réalisées conserveront leur propre
                                    copie du texte.
                                </p>

                                {error && (
                                    <div className="medical-error">
                                        <AlertCircle size={16} />
                                        <span>{error}</span>
                                    </div>
                                )}
                            </div>

                            <div className="medical-modal-footer">
                                <button
                                    type="button"
                                    className="medical-cancel-button"
                                    onClick={() => setDescriptionToDelete(null)}
                                    disabled={deletingId === descriptionToDelete.id}
                                >
                                    Annuler
                                </button>

                                <button
                                    type="button"
                                    className="medical-delete-confirm-button"
                                    onClick={handleDelete}
                                    disabled={deletingId === descriptionToDelete.id}
                                >
                                    {deletingId === descriptionToDelete.id ? (
                                        <>
                                            <RefreshCw size={16} className="spin" />
                                            Suppression...
                                        </>
                                    ) : (
                                        <>
                                            <Trash2 size={16} />
                                            Supprimer
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

            </section>

            <div className="experimental-privacy-note">
                <AlertCircle size={16} />

                <p>
                    Les descriptions de cette bibliothèque sont des ressources
                    expérimentales partagées. Leur utilisation avec GLoRIA produit
                    des scores de similarité et ne constitue pas un diagnostic médical.
                </p>
            </div>

        </div>



    );
}

export default MedicalLibrary;