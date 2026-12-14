import { useCallback, useEffect, useState } from 'react';

import {
  ArrowLeft,
  CalendarDays,
  FileImage,
  ScanLine,
  AlertCircle,
  RefreshCw,
  Info,
  ClipboardCheck
} from 'lucide-react';

import {
  getHistoryById,
  getHistoryImage,
  getAnalysisFeedback,
  saveAnalysisFeedback,
  deleteAnalysisFeedback
} from '../services/api';

import ResultFeedback from '../components/feedback/ResultFeedback';

function HistoryDetail({ analysisId, onBack }) {
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [imageError, setImageError] = useState('');

  // Avis des experts : tous les avis, et la description en cours d'enregistrement.
  const [feedbacks, setFeedbacks] = useState([]);
  const [feedbackError, setFeedbackError] = useState('');
  const [savingDescription, setSavingDescription] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function loadAnalysis() {
      try {
        setLoading(true);
        setError('');

        const data = await getHistoryById(analysisId);

        if (!cancelled) {
          setAnalysis(data.analysis);
        }

      } catch (err) {
        if (!cancelled) {
          setError(
            err.message || 'Impossible de récupérer cette analyse.'
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadAnalysis();

    return () => {
      cancelled = true;
    };
  }, [analysisId]);

  useEffect(() => {
    let cancelled = false;
    let objectUrl = null;

    async function loadImage() {
      try {
        setImageUrl('');
        setImageError('');

        const url = await getHistoryImage(analysisId);

        if (!cancelled) {
          objectUrl = url;
          setImageUrl(url);
        } else {
          URL.revokeObjectURL(url);
        }

      } catch (err) {
        if (!cancelled) {
          setImageError(
            err.message || "Impossible de charger l'image."
          );
        }
      }
    }

    loadImage();

    return () => {
      cancelled = true;

      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [analysisId]);

  useEffect(() => {
    let cancelled = false;

    async function loadFeedback() {
      try {
        setFeedbackError('');
        const data = await getAnalysisFeedback(analysisId);

        if (!cancelled) {
          setFeedbacks(data.feedbacks || []);
        }
      } catch (err) {
        if (!cancelled) {
          setFeedbacks([]);
          setFeedbackError(
            err.message || 'Impossible de charger les avis des experts.'
          );
        }
      }
    }

    loadFeedback();

    return () => {
      cancelled = true;
    };
  }, [analysisId]);

  // Enregistre (ou remplace) l'avis de l'utilisateur connecté.
  // Renvoie true si l'enregistrement a réussi.
  const handleSaveFeedback = useCallback(async (description, { verdict, comment }) => {
    setSavingDescription(description);
    setFeedbackError('');

    try {
      const data = await saveAnalysisFeedback(analysisId, {
        description,
        verdict,
        comment
      });

      setFeedbacks(current => [
        ...current.filter(f => !(f.isMine && f.description === description)),
        data.feedback
      ]);

      return true;
    } catch (err) {
      setFeedbackError(err.message || 'Impossible d’enregistrer cet avis.');
      return false;
    } finally {
      setSavingDescription(null);
    }
  }, [analysisId]);

  const handleRemoveFeedback = useCallback(async description => {
    setSavingDescription(description);
    setFeedbackError('');

    try {
      await deleteAnalysisFeedback(analysisId, description);

      setFeedbacks(current =>
        current.filter(f => !(f.isMine && f.description === description))
      );
    } catch (err) {
      setFeedbackError(err.message || 'Impossible de retirer cet avis.');
    } finally {
      setSavingDescription(null);
    }
  }, [analysisId]);

  if (loading) {
    return (
      <div className="history-loading history-detail-loading">
        <RefreshCw size={25} className="spin" />
        <p>Chargement des détails...</p>
      </div>
    );
  }

  if (error || !analysis) {
    return (
      <div className="history-page">

        <button className="back-button" onClick={onBack}>
          <ArrowLeft size={17} />
          Retour à l'historique
        </button>

        <div className="history-error">
          <AlertCircle size={18} />
          {error || 'Analyse introuvable.'}
        </div>

      </div>
    );
  }

  const response = analysis.results?.response || {};
  const results = response.results || [];
  const descriptions = analysis.results?.descriptions || [];

  const sortedResults = [...results].sort(
    (a, b) => b.similarity - a.similarity
  );

  const myFeedbacks = feedbacks.filter(f => f.isMine);
  const evaluatedCount = sortedResults.filter(result =>
    myFeedbacks.some(f => f.description === result.description)
  ).length;

  const formattedDate = new Date(
    analysis.createdAt
  ).toLocaleString('fr-FR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  return (
    <div className="history-page">

      <button
        className="back-button history-back-button"
        onClick={onBack}
      >
        <ArrowLeft size={17} />
        Retour à l'historique
      </button>

      <section className="history-detail-heading">

        <div>
          <span className="welcome-label">DÉTAIL DE L'ANALYSE</span>

          <h1>Résultats de l'analyse</h1>

          <p>{analysis.filename}</p>
        </div>

        <span className="history-detail-model">
          {analysis.modelName}
        </span>

      </section>

      <section className="history-detail-grid">

        <div className="history-detail-image-card">

          <div className="history-detail-card-heading">
            <div className="panel-title-icon">
              <FileImage size={20} />
            </div>

            <div>
              <h2>Image radiographique</h2>
              <p>Image originale enregistrée</p>
            </div>
          </div>

          <div className="history-detail-image">

            {imageUrl ? (
              <img
                src={imageUrl}
                alt={analysis.filename}
              />
            ) : imageError ? (
              <div className="history-image-placeholder">
                {imageError}
              </div>
            ) : (
              <div className="history-image-placeholder">
                <RefreshCw size={22} className="spin" />
                <p>Chargement de l'image...</p>
              </div>
            )}

          </div>

          <div className="history-file-name">
            {analysis.filename}
          </div>

        </div>

        <div className="history-detail-info-card">

          <h2>Informations générales</h2>

          <div className="history-information-item">
            <CalendarDays size={18} />

            <div>
              <span>Date de l'analyse</span>
              <strong>{formattedDate}</strong>
            </div>
          </div>

          <div className="history-information-item">
            <ScanLine size={18} />

            <div>
              <span>Descriptions comparées</span>
              <strong>{analysis.totalDescriptions}</strong>
            </div>
          </div>

          <div className="history-information-item">
            <FileImage size={18} />

            <div>
              <span>Modèle utilisé</span>
              <strong>{analysis.modelName}</strong>
            </div>
          </div>

          <div className="history-detail-note">
            <Info size={17} />

            <p>
              Les scores représentent des valeurs de similarité
              image-texte produites par GLoRIA. Ils ne constituent
              pas des probabilités diagnostiques ni un diagnostic médical.
            </p>
          </div>

        </div>

      </section>

      <section className="history-results-panel">

        <div className="history-results-heading">
          <div>
            <h2>Résultats de similarité</h2>
            <p>
              Classement des descriptions selon leur similarité avec l'image.
            </p>
          </div>

          <div className="history-results-badges">
            {sortedResults.length > 0 && (
              <span
                className={`feedback-progress ${evaluatedCount === sortedResults.length ? 'complete' : ''}`}
                title="Résultats que vous avez évalués"
              >
                <ClipboardCheck size={14} />
                Évalués : {evaluatedCount} / {sortedResults.length}
              </span>
            )}

            <span className="history-results-count">
              {sortedResults.length} résultats
            </span>
          </div>
        </div>

        {feedbackError && (
          <div className="feedback-error" role="alert">
            {feedbackError}
          </div>
        )}

        {sortedResults.length > 0 ? (

          <div className="results-list">

            {sortedResults.map((result, index) => (

              <div className="result-item with-feedback" key={index}>

                <div className="result-item-main">
                  <div className="result-rank">
                    {index + 1}
                  </div>

                  <div className="result-description">
                    <strong>{result.description}</strong>
                  </div>

                  <div className="result-score">
                    {Number(result.similarity).toFixed(4)}
                  </div>
                </div>

                <ResultFeedback
                  myFeedback={myFeedbacks.find(f => f.description === result.description)}
                  otherFeedbacks={feedbacks.filter(
                    f => !f.isMine && f.description === result.description
                  )}
                  saving={savingDescription === result.description}
                  onSave={values => handleSaveFeedback(result.description, values)}
                  onRemove={() => handleRemoveFeedback(result.description)}
                />

              </div>

            ))}

          </div>

        ) : (

          <div className="history-empty">
            <AlertCircle size={25} />
            <p>Aucun résultat de similarité disponible.</p>
          </div>

        )}

        {descriptions.length > 0 && (
          <div className="history-descriptions">

            <h3>Descriptions utilisées lors de l'analyse</h3>

            <div className="history-description-list">
              {descriptions.map((description, index) => (
                <div key={index} className="history-description-item">
                  <span>{index + 1}</span>
                  <p>{description}</p>
                </div>
              ))}
            </div>

          </div>
        )}

      </section>

    </div>
  );
}

export default HistoryDetail;