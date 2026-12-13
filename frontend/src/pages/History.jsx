import { useEffect, useState } from 'react';

import {
  History as HistoryIcon,
  Search,
  FileImage,
  CalendarDays,
  ScanLine,
  Eye,
  Trash2,
  RefreshCw,
  Plus,
  AlertCircle
} from 'lucide-react';

import {
  getHistory,
  deleteHistory,
  getHistoryImage
} from '../services/api';

function formatDate(date) {
  return new Date(date).toLocaleString('fr-FR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function ProtectedHistoryImage({ analysisId, filename }) {
  const [imageUrl, setImageUrl] = useState('');
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl = null;

    async function loadImage() {
      try {
        const url = await getHistoryImage(analysisId);

        if (active) {
          objectUrl = url;
          setImageUrl(url);
        } else {
          URL.revokeObjectURL(url);
        }
      } catch (error) {
        if (active) {
          setImageError(true);
        }
      }
    }

    loadImage();

    return () => {
      active = false;

      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [analysisId]);

  if (imageError) {
    return <div className="history-image-placeholder">Image indisponible</div>;
  }

  if (!imageUrl) {
    return <div className="history-image-placeholder">Chargement...</div>;
  }

  return <img src={imageUrl} alt={filename} />;
}

function History({ onView, onNewAnalysis }) {
  const [analyses, setAnalyses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [deletingId, setDeletingId] = useState(null);

  async function loadHistory() {
    try {
      setLoading(true);
      setError('');

      const data = await getHistory();

      setAnalyses(data.analyses || []);

    } catch (err) {
      setError(err.message || 'Impossible de charger l’historique.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadHistory();
  }, []);

  async function handleDelete(id) {
    const confirmed = window.confirm(
      'Voulez-vous vraiment supprimer cette analyse et son image ?'
    );

    if (!confirmed) return;

    try {
      setDeletingId(id);

      await deleteHistory(id);

      setAnalyses((previous) =>
        previous.filter((analysis) => analysis.id !== id)
      );

    } catch (err) {
      setError(err.message || 'La suppression a échoué.');
    } finally {
      setDeletingId(null);
    }
  }

  const filteredAnalyses = analyses.filter((analysis) =>
    analysis.filename.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="history-page">

      <section className="history-welcome">
        <div>
          <span className="welcome-label">GESTION DES ANALYSES</span>

          <h1>Historique des analyses</h1>

          <p>
            Retrouvez et consultez les analyses radiographiques
            précédemment effectuées.
          </p>
        </div>

        <div className="history-welcome-icon">
          <HistoryIcon size={30} />
        </div>
      </section>

      <section className="history-stats">

        <div className="history-stat-card">
          <div className="history-stat-icon blue">
            <FileImage size={20} />
          </div>

          <div>
            <span>Total des analyses</span>
            <h2>{analyses.length}</h2>
          </div>
        </div>

        <div className="history-stat-card">
          <div className="history-stat-icon turquoise">
            <ScanLine size={20} />
          </div>

          <div>
            <span>Modèle utilisé</span>
            <h2>GLoRIA</h2>
          </div>
        </div>

      </section>

      <section className="history-panel">

        <div className="history-panel-heading">
          <div>
            <h2>Analyses enregistrées</h2>
            <p>
              Consultez les résultats de vos précédentes analyses.
            </p>
          </div>

          <button
            className="history-refresh-button"
            onClick={loadHistory}
            disabled={loading}
            title="Actualiser"
          >
            <RefreshCw size={16} className={loading ? 'spin' : ''} />
            Actualiser
          </button>
        </div>

        <div className="history-toolbar">

          <div className="history-search">
            <Search size={17} />

            <input
              type="text"
              placeholder="Rechercher par nom de fichier..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <button
            className="primary-button history-new-button"
            onClick={onNewAnalysis}
          >
            <Plus size={17} />
            Nouvelle analyse
          </button>

        </div>

        {error && (
          <div className="history-error">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        {loading ? (

          <div className="history-loading">
            <RefreshCw size={25} className="spin" />
            <p>Chargement de l'historique...</p>
          </div>

        ) : filteredAnalyses.length === 0 ? (

          <div className="history-empty">
            <div className="history-empty-icon">
              <FileImage size={30} />
            </div>

            <h3>
              {search
                ? 'Aucune analyse trouvée'
                : 'Aucune analyse enregistrée'}
            </h3>

            <p>
              {search
                ? 'Essayez avec un autre nom de fichier.'
                : 'Les analyses réussies apparaîtront ici automatiquement.'}
            </p>

            {!search && (
              <button
                className="primary-button"
                onClick={onNewAnalysis}
              >
                <Plus size={17} />
                Effectuer une analyse
              </button>
            )}
          </div>

        ) : (

          <div className="history-grid">

            {filteredAnalyses.map((analysis) => (

              <article
                className="history-card"
                key={analysis.id}
              >

                <div className="history-card-image">
                  <ProtectedHistoryImage
                    analysisId={analysis.id}
                    filename={analysis.filename}
                  />

                  <span className="history-model-badge">
                    {analysis.modelName}
                  </span>
                </div>

                <div className="history-card-content">

                  <h3 title={analysis.filename}>
                    {analysis.filename}
                  </h3>

                  <div className="history-card-info">
                    <span>
                      <CalendarDays size={14} />
                      {formatDate(analysis.createdAt)}
                    </span>

                    <span>
                      <ScanLine size={14} />
                      {analysis.totalDescriptions} descriptions
                    </span>
                  </div>

                  <div className="history-card-actions">

                    <button
                      className="history-view-button"
                      onClick={() => onView(analysis.id)}
                    >
                      <Eye size={16} />
                      Consulter
                    </button>

                    <button
                      className="history-delete-button"
                      onClick={() => handleDelete(analysis.id)}
                      disabled={deletingId === analysis.id}
                      title="Supprimer cette analyse"
                    >
                      {deletingId === analysis.id ? (
                        <RefreshCw size={16} className="spin" />
                      ) : (
                        <Trash2 size={16} />
                      )}
                    </button>

                  </div>

                </div>

              </article>

            ))}

          </div>

        )}

      </section>

    </div>
  );
}

export default History;