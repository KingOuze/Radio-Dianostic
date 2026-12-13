import { useEffect, useState } from 'react';

import {
  ArrowLeft,
  FolderOpen,
  CalendarDays,
  FileImage,
  ScanLine,
  Archive,
  AlertCircle,
  RefreshCw,
  Eye,
  Plus
} from 'lucide-react';

import {
  getExperimentalCaseById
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

function ExperimentalCaseDetail({
  caseId,
  onBack,
  onViewAnalysis,
  onNewAnalysis
}) {
  const [experimentalCase, setExperimentalCase] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function loadCase() {
      try {
        setLoading(true);
        setError('');

        const data = await getExperimentalCaseById(caseId);

        if (!cancelled) {
          setExperimentalCase(data.experimentalCase);
        }

      } catch (err) {
        if (!cancelled) {
          setError(
            err.message || 'Impossible de récupérer ce cas expérimental.'
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadCase();

    return () => {
      cancelled = true;
    };
  }, [caseId]);

  if (loading) {
    return (
      <div className="history-loading">
        <RefreshCw size={25} className="spin" />
        <p>Chargement du cas expérimental...</p>
      </div>
    );
  }

  if (error || !experimentalCase) {
    return (
      <div className="experimental-cases-page">

        <button className="back-button" onClick={onBack}>
          <ArrowLeft size={17} />
          Retour aux cas expérimentaux
        </button>

        <div className="history-error">
          <AlertCircle size={18} />
          {error || 'Cas expérimental introuvable.'}
        </div>

      </div>
    );
  }

  const analyses = experimentalCase.analyses || [];
  const isArchived = experimentalCase.status === 'archived';

  return (
    <div className="experimental-cases-page">

      {/* RETOUR */}

      <button
        className="back-button history-back-button"
        onClick={onBack}
      >
        <ArrowLeft size={17} />
        Retour aux cas expérimentaux
      </button>

      {/* EN-TÊTE */}

      <section className="experimental-detail-heading">

        <div>
          <span className="welcome-label">
            DÉTAIL DU CAS EXPÉRIMENTAL
          </span>

          <h1>{experimentalCase.title}</h1>

          <p>{experimentalCase.caseCode}</p>
        </div>

        <span
          className={`experimental-status ${
            isArchived ? 'archived' : 'active'
          }`}
        >
          {isArchived ? 'Archivé' : 'Actif'}
        </span>

      </section>

      {/* INFORMATIONS */}

      <section className="experimental-detail-grid">

        <div className="experimental-detail-info-card">

          <div className="experimental-detail-card-heading">
            <div className="experimental-stat-icon blue">
              <FolderOpen size={20} />
            </div>

            <div>
              <h2>Informations générales</h2>
              <p>Informations du dossier expérimental</p>
            </div>
          </div>

          <div className="experimental-information-item">
            <FolderOpen size={18} />

            <div>
              <span>Code anonyme</span>
              <strong>{experimentalCase.caseCode}</strong>
            </div>
          </div>

          <div className="experimental-information-item">
            <CalendarDays size={18} />

            <div>
              <span>Date de création</span>
              <strong>{formatDate(experimentalCase.createdAt)}</strong>
            </div>
          </div>

          <div className="experimental-information-item">
            <FileImage size={18} />

            <div>
              <span>Nombre d'analyses</span>
              <strong>{analyses.length}</strong>
            </div>
          </div>

          <div className="experimental-information-item">
            <Archive size={18} />

            <div>
              <span>Statut</span>
              <strong>{isArchived ? 'Archivé' : 'Actif'}</strong>
            </div>
          </div>

        </div>

        <div className="experimental-detail-description-card">

          <h2>Description</h2>

          <p>
            {experimentalCase.description ||
              'Aucune description renseignée.'}
          </p>

          <div className="experimental-detail-observations">

            <h3>Observations</h3>

            <p>
              {experimentalCase.observations ||
                'Aucune observation renseignée.'}
            </p>

          </div>

          {isArchived && (
            <div className="experimental-archived-notice">
              <Archive size={17} />

              <p>
                Ce cas est archivé. Il reste consultable, mais
                ne peut plus recevoir de nouvelles analyses.
              </p>
            </div>
          )}

        </div>

      </section>

      {/* ANALYSES ASSOCIÉES */}

      <section className="experimental-panel">

        <div className="experimental-panel-heading">

          <div>
            <h2>Analyses associées</h2>

            <p>
              Consultez les analyses enregistrées dans ce cas.
            </p>
          </div>

          {!isArchived && (
            <button
              className="primary-button experimental-create-button"
              onClick={() => onNewAnalysis(experimentalCase.id)}
            >
              <Plus size={17} />
              Nouvelle analyse
            </button>
          )}

        </div>

        {analyses.length === 0 ? (

          <div className="history-empty">

            <div className="history-empty-icon">
              <FileImage size={30} />
            </div>

            <h3>Aucune analyse associée</h3>

            <p>
              {isArchived
                ? 'Ce cas archivé ne contient aucune analyse.'
                : 'Les analyses associées à ce cas apparaîtront ici.'}
            </p>

            {!isArchived && (
              <button
                className="primary-button"
                onClick={() => onNewAnalysis(experimentalCase.id)}
              >
                <Plus size={17} />
                Effectuer une analyse
              </button>
            )}

          </div>

        ) : (

          <div className="experimental-analysis-list">

            {analyses.map((analysis) => (

              <article
                className="experimental-analysis-item"
                key={analysis.id}
              >

                <div className="experimental-analysis-icon">
                  <FileImage size={21} />
                </div>

                <div className="experimental-analysis-content">

                  <h3>{analysis.filename}</h3>

                  <div className="experimental-analysis-meta">

                    <span>
                      <CalendarDays size={14} />
                      {formatDate(analysis.createdAt)}
                    </span>

                    <span>
                      <ScanLine size={14} />
                      {analysis.totalDescriptions} descriptions
                    </span>

                  </div>

                </div>

                <button
                  className="history-view-button"
                  onClick={() => onViewAnalysis(analysis.id)}
                >
                  <Eye size={16} />
                  Consulter
                </button>

              </article>

            ))}

          </div>

        )}

      </section>

    </div>
  );
}

export default ExperimentalCaseDetail;