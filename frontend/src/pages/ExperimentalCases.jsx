import { useEffect, useState } from 'react';

import {
  FolderOpen,
  Search,
  Plus,
  Eye,
  Edit3,
  Archive,
  Trash2,
  RefreshCw,
  AlertCircle,
  CalendarDays,
  FileImage,
  X
} from 'lucide-react';

import {
  getExperimentalCases,
  createExperimentalCase,
  updateExperimentalCase,
  deleteExperimentalCase
} from '../services/api';

function formatDate(date) {
  return new Date(date).toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric'
  });
}

function ExperimentalCases({ onView }) {
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [editingCase, setEditingCase] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const [form, setForm] = useState({
    title: '',
    description: '',
    observations: ''
  });

  async function loadCases() {
    try {
      setLoading(true);
      setError('');

      const data = await getExperimentalCases();

      setCases(data.cases || []);

    } catch (err) {
      setError(
        err.message || 'Impossible de charger les cas expérimentaux.'
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCases();
  }, []);

  function openCreateForm() {
    setEditingCase(null);

    setForm({
      title: '',
      description: '',
      observations: ''
    });

    setShowForm(true);
  }

  function openEditForm(item) {
    if (item.status === 'archived') return;

    setEditingCase(item);

    setForm({
      title: item.title || '',
      description: item.description || '',
      observations: item.observations || ''
    });

    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditingCase(null);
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

    if (!form.title.trim()) {
      setError('Le titre du cas est obligatoire.');
      return;
    }

    try {
      setSaving(true);
      setError('');

      if (editingCase) {
        await updateExperimentalCase(editingCase.id, form);
      } else {
        await createExperimentalCase(form);
      }

      closeForm();
      await loadCases();

    } catch (err) {
      setError(err.message || 'Impossible d\'enregistrer le cas.');
    } finally {
      setSaving(false);
    }
  }

  async function handleArchive(item) {
    if (item.status === 'archived') return;

    const confirmed = window.confirm(
      `Voulez-vous archiver le cas ${item.caseCode} ?\n\n` +
      'Il restera consultable, mais ne pourra plus recevoir de nouvelles analyses.'
    );

    if (!confirmed) return;

    try {
      setError('');

      await updateExperimentalCase(item.id, {
        status: 'archived'
      });

      await loadCases();

    } catch (err) {
      setError(err.message || "L'archivage a échoué.");
    }
  }

  async function handleReactivate(item) {
    const confirmed = window.confirm(
      `Voulez-vous réactiver le cas ${item.caseCode} ?`
    );

    if (!confirmed) return;

    try {
      setError('');

      await updateExperimentalCase(item.id, {
        status: 'active'
      });

      await loadCases();

    } catch (err) {
      setError(err.message || 'La réactivation a échoué.');
    }
  }

  async function handleDelete(item) {
    const confirmed = window.confirm(
      `Voulez-vous vraiment supprimer le cas ${item.caseCode} ?\n\n` +
      'Les analyses associées seront conservées dans la base de données.'
    );

    if (!confirmed) return;

    try {
      setDeletingId(item.id);
      setError('');

      await deleteExperimentalCase(item.id);

      setCases((previous) =>
        previous.filter((current) => current.id !== item.id)
      );

    } catch (err) {
      setError(err.message || 'La suppression a échoué.');
    } finally {
      setDeletingId(null);
    }
  }

  const filteredCases = cases.filter((item) => {
    const query = search.toLowerCase();

    return (
      item.caseCode?.toLowerCase().includes(query) ||
      item.title?.toLowerCase().includes(query)
    );
  });

  const activeCount = cases.filter(
    (item) => item.status === 'active'
  ).length;

  const archivedCount = cases.filter(
    (item) => item.status === 'archived'
  ).length;

  return (
    <div className="experimental-cases-page">

      {/* EN-TÊTE */}

      <section className="experimental-welcome">

        <div>
          <span className="welcome-label">
            GESTION DES DONNÉES EXPÉRIMENTALES
          </span>

          <h1>Cas expérimentaux</h1>

          <p>
            Organisez et consultez vos cas anonymisés ainsi que
            les analyses radiographiques qui leur sont associées.
          </p>
        </div>

        <div className="experimental-welcome-icon">
          <FolderOpen size={30} />
        </div>

      </section>

      {/* STATISTIQUES */}

      <section className="experimental-stats">

        <div className="experimental-stat-card">
          <div className="experimental-stat-icon blue">
            <FolderOpen size={20} />
          </div>

          <div>
            <span>Total des cas</span>
            <h2>{cases.length}</h2>
          </div>
        </div>

        <div className="experimental-stat-card">
          <div className="experimental-stat-icon turquoise">
            <FileImage size={20} />
          </div>

          <div>
            <span>Cas actifs</span>
            <h2>{activeCount}</h2>
          </div>
        </div>

        <div className="experimental-stat-card">
          <div className="experimental-stat-icon orange">
            <Archive size={20} />
          </div>

          <div>
            <span>Cas archivés</span>
            <h2>{archivedCount}</h2>
          </div>
        </div>

      </section>

      {/* PANNEAU PRINCIPAL */}

      <section className="experimental-panel">

        <div className="experimental-panel-heading">

          <div>
            <h2>Cas enregistrés</h2>

            <p>
              Gérez vos dossiers expérimentaux anonymisés.
            </p>
          </div>

          <button
            className="history-refresh-button"
            onClick={loadCases}
            disabled={loading}
          >
            <RefreshCw
              size={16}
              className={loading ? 'spin' : ''}
            />
            Actualiser
          </button>

        </div>

        <div className="experimental-toolbar">

          <div className="history-search">
            <Search size={17} />

            <input
              type="text"
              placeholder="Rechercher par code ou titre..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <button
            className="primary-button experimental-create-button"
            onClick={openCreateForm}
          >
            <Plus size={17} />
            Nouveau cas
          </button>

        </div>

        {error && (
          <div className="history-error">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        {/* FORMULAIRE */}

        {showForm && (

          <form
            className="experimental-form"
            onSubmit={handleSubmit}
          >

            <div className="experimental-form-heading">

              <div>
                <h3>
                  {editingCase
                    ? 'Modifier le cas expérimental'
                    : 'Créer un cas expérimental'}
                </h3>

                <p>
                  Les informations doivent rester anonymes.
                </p>
              </div>

              <button
                type="button"
                className="experimental-close-button"
                onClick={closeForm}
              >
                <X size={19} />
              </button>

            </div>

            <div className="experimental-form-field">

              <label htmlFor="case-title">
                Titre du cas *
              </label>

              <input
                id="case-title"
                type="text"
                name="title"
                placeholder="Ex : Cas thoracique expérimental 01"
                value={form.title}
                onChange={handleFormChange}
                maxLength={255}
                required
              />

            </div>

            <div className="experimental-form-field">

              <label htmlFor="case-description">
                Description
              </label>

              <textarea
                id="case-description"
                name="description"
                placeholder="Description générale du cas..."
                value={form.description}
                onChange={handleFormChange}
                rows={3}
              />

            </div>

            <div className="experimental-form-field">

              <label htmlFor="case-observations">
                Observations
              </label>

              <textarea
                id="case-observations"
                name="observations"
                placeholder="Observations expérimentales..."
                value={form.observations}
                onChange={handleFormChange}
                rows={3}
              />

            </div>

            <div className="experimental-form-actions">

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
                  editingCase
                    ? 'Enregistrer les modifications'
                    : 'Créer le cas'
                )}
              </button>

            </div>

          </form>

        )}

        {/* LISTE */}

        {loading ? (

          <div className="history-loading">
            <RefreshCw size={25} className="spin" />
            <p>Chargement des cas expérimentaux...</p>
          </div>

        ) : filteredCases.length === 0 ? (

          <div className="history-empty">

            <div className="history-empty-icon">
              <FolderOpen size={30} />
            </div>

            <h3>
              {search
                ? 'Aucun cas trouvé'
                : 'Aucun cas expérimental enregistré'}
            </h3>

            <p>
              {search
                ? 'Essayez avec un autre code ou titre.'
                : 'Créez votre premier cas expérimental pour commencer.'}
            </p>

            {!search && (
              <button
                className="primary-button"
                onClick={openCreateForm}
              >
                <Plus size={17} />
                Créer un cas
              </button>
            )}

          </div>

        ) : (

          <div className="experimental-grid">

            {filteredCases.map((item) => (

              <article
                className="experimental-card"
                key={item.id}
              >

                <div className="experimental-card-top">

                  <span className="experimental-case-code">
                    {item.caseCode}
                  </span>

                  <span
                    className={`experimental-status ${
                      item.status === 'active'
                        ? 'active'
                        : 'archived'
                    }`}
                  >
                    {item.status === 'active'
                      ? 'Actif'
                      : 'Archivé'}
                  </span>

                </div>

                <div className="experimental-card-content">

                  <h3 title={item.title}>
                    {item.title}
                  </h3>

                  <p className="experimental-card-description">
                    {item.description || 'Aucune description renseignée.'}
                  </p>

                  <div className="experimental-card-info">

                    <span>
                      <CalendarDays size={14} />
                      {formatDate(item.createdAt)}
                    </span>

                    <span>
                      <FileImage size={14} />
                      {item.totalAnalyses || 0} analyse(s)
                    </span>

                  </div>

                </div>

                <div className="experimental-card-actions">

                  <button
                    className="history-view-button"
                    onClick={() => onView(item.id)}
                  >
                    <Eye size={16} />
                    Consulter
                  </button>

                  {item.status === 'active' && (
                    <>
                      <button
                        className="experimental-icon-button"
                        onClick={() => openEditForm(item)}
                        title="Modifier"
                      >
                        <Edit3 size={16} />
                      </button>

                      <button
                        className="experimental-icon-button archive"
                        onClick={() => handleArchive(item)}
                        title="Archiver"
                      >
                        <Archive size={16} />
                      </button>
                    </>
                  )}

                  {item.status === 'archived' && (
                    <button
                      className="experimental-icon-button"
                      onClick={() => handleReactivate(item)}
                      title="Réactiver"
                    >
                      <RefreshCw size={16} />
                    </button>
                  )}

                  <button
                    className="history-delete-button"
                    onClick={() => handleDelete(item)}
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

      </section>

      <div className="experimental-privacy-note">
        <AlertCircle size={16} />

        <p>
          Les cas expérimentaux doivent contenir uniquement des
          informations anonymisées. N'enregistrez aucune donnée
          permettant d'identifier directement un patient.
        </p>
      </div>

    </div>
  );
}

export default ExperimentalCases;