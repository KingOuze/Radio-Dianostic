import { useEffect, useState } from 'react';

import {
  ScanLine,
  Image,
  Activity,
  ArrowUpRight,
  Clock3,
  ShieldCheck,
  RefreshCw,
  AlertCircle
} from 'lucide-react';

import { useBackendStatus } from '../context/BackendStatusContext';

import {
  getHistory,
  getExperimentalCases,
  getMedicalDescriptions,
  getHistoryImage
} from '../services/api';

function formatDate(date) {
  return new Date(date).toLocaleString('fr-FR', {
    day: '2-digit',
    month: 'short',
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


function Dashboard({ onNavigate }) {
  const [analyses, setAnalyses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [experimentalCasesCount, setExperimentalCasesCount] = useState(0);
  const [medicalDescriptionsCount, setMedicalDescriptionsCount] = useState(0);

  const { backend, ai } = useBackendStatus();

 



useEffect(() => {
  async function loadDashboard() {
    try {
      setLoading(true);
      setError('');

      const [historyData, casesData, descriptionsData] = await Promise.all([
        getHistory(),
        getExperimentalCases(),
        getMedicalDescriptions()
      ]);

      setAnalyses(historyData.analyses || []);

      setExperimentalCasesCount(casesData.total || 0);

      setMedicalDescriptionsCount(descriptionsData.totalGlobal || 0);

    } catch (err) {
      setError(
        err.message || 'Impossible de charger les statistiques.'
      );
    } finally {
      setLoading(false);
    }
  }

  loadDashboard();
}, []);

const recentAnalyses = analyses.slice(0, 3);

const statusConfig = {
  healthy: { text: "Disponible", color: "#16a34a" },     // Vert
  checking: { text: "Vérification...", color: "#d97706" }, // Orange/Jaune
  not_ready: { text: "Initialisation...", color: "#ea580c" }, // Orange
  unavailable: { text: "Indisponible", color: "#dc2626" }, // Rouge
};
const currentStatus = statusConfig[backend.status] || statusConfig.unavailable;

return (
  <div className="dashboard">

    <section className="welcome-section">
      <div>
        <span className="welcome-label">ESPACE DE TRAVAIL</span>

        <h1>Tableau de bord</h1>

        <p>
          Bienvenue sur Radio-Diagnostic.
          Analysez vos radiographies grâce à l'intelligence artificielle.
        </p>
      </div>

      <div className="welcome-icon">
        <Activity size={38} />
      </div>
    </section>

    {error && (
      <div className="dashboard-error">
        <AlertCircle size={18} />
        <span>{error}</span>
      </div>
    )}

    <section className="stats-grid">

      {/* Analyses totales */}
      <div className="stat-card">
        <div className="stat-icon blue">
          <ScanLine size={22} />
        </div>

        <span>Analyses totales</span>

        <h2>{loading ? '--' : analyses.length}</h2>

        <small>Toutes les analyses enregistrées</small>
      </div>

      {/* Cas expérimentaux */}
      <div className="stat-card">
        <div className="stat-icon turquoise">
          <Image size={22} />
        </div>

        <span>Cas expérimentaux</span>

        <h2>{loading ? '--' : experimentalCasesCount}</h2>

        <small>Cas créés dans l'application</small>
      </div>

      {/* Bibliothèque médicale */}
      <div className="stat-card">
        <div className="stat-icon purple">
          <Activity size={22} />
        </div>

        <span>Descriptions médicales</span>

        <h2>{loading ? '--' : medicalDescriptionsCount}</h2>

        <small>Descriptions dans la bibliothèque</small>
      </div>

      {/* État du service IA */}
      <div className="stat-card">
        <div className="stat-icon green">
          <ShieldCheck size={22} />
        </div>

        <span>Service IA</span>

        <h2
          className="model-name"
          style={{
            color: currentStatus.color,
            fontWeight: '500'
          }}
        >
          {ai.status === 'checking'
            ? 'Vérification...'
            : ai.status === 'healthy'
              ? 'Opérationnel'
              : ai.status === 'not_ready'
                ? 'Initialisation'
                : 'Indisponible'}
        </h2>

        <small style={{ color: currentStatus.color, fontWeight: '500' }}>
          Backend : {
            backend.status === 'healthy'
              ? 'Disponible'
              : backend.status === 'checking'
                ? 'Vérification...'
                : 'Indisponible'
          }
        </small>
      </div>

    </section>

    <section className="main-dashboard-grid">

      <div className="analysis-card">

        <div className="card-heading">
          <div>
            <span className="welcome-label">ANALYSE MÉDICALE</span>

            <h2>Commencer une analyse</h2>

            <p>
              Explorez les correspondances entre une radiographie
              et des descriptions médicales.
            </p>
          </div>

          <div className="card-heading-icon">
            <ScanLine size={25} />
          </div>
        </div>

        <div className="analysis-illustration">
          <div className="illustration-circle">
            <Image size={45} />
          </div>

          <h3>Votre prochaine analyse commence ici</h3>

          <p>
            Importez une radiographie thoracique pour explorer
            ses correspondances avec les descriptions textuelles.
          </p>

          <button
            className="primary-button"
            onClick={() => onNavigate('analysis')}
          >
            <ScanLine size={18} />
            Nouvelle analyse
            <ArrowUpRight size={17} />
          </button>
        </div>

      </div>

      <div className="side-dashboard">

        <div className="info-card">

          <div className="info-card-heading">
            <Clock3 size={20} />
            <h3>Activité récente</h3>
          </div>

          {loading ? (
            <div className="empty-state">
              <RefreshCw size={25} className="spin" />
              <p>Chargement des analyses...</p>
            </div>
          ) : recentAnalyses.length === 0 ? (
            <div className="empty-state">
              <Image size={28} />
              <p>Aucune analyse enregistrée.</p>
              <span>Vos futures analyses apparaîtront ici.</span>
            </div>
          ) : (
            <div className="dashboard-recent-list">
              {recentAnalyses.map((analysis) => (
                <div
                  className="dashboard-recent-item"
                  key={analysis.id}
                >
                  <ProtectedHistoryImage
                    analysisId={analysis.id}
                    filename={analysis.filename}
                  />

                  <div className="dashboard-recent-info">
                    <strong title={analysis.filename}>
                      {analysis.filename}
                    </strong>

                    <span>{formatDate(analysis.createdAt)}</span>
                  </div>
                </div>
              ))}

              <button
                className="dashboard-history-link"
                onClick={() => onNavigate('history')}
              >
                Consulter tout l'historique
                <ArrowUpRight size={16} />
              </button>
            </div>
          )}

        </div>

        <div className="info-card model-card">

          <div className="info-card-heading">
            <Activity size={20} />
            <h3>Modèle d'analyse</h3>
          </div>

          <div className="model-information">
            <div className="model-badge">G</div>

            <div>
              <strong>GLoRIA</strong>
              <p>
                Global-Local Image-Text Representation Learning
              </p>
            </div>
          </div>

          <div className="model-description">
            Modèle pré-entraîné utilisé pour mesurer
            les similarités entre images radiographiques
            et descriptions textuelles.
          </div>

        </div>

      </div>

    </section>

  </div>
);
}

export default Dashboard;