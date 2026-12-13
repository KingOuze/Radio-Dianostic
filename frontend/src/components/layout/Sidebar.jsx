import {
  LayoutDashboard,
  ScanLine,
  History,
  Settings,
  Activity,
  Stethoscope,
  FolderOpen,
  BookOpen,
  Users
} from 'lucide-react';

import { useBackendStatus } from '../../context/BackendStatusContext';
import { useAuth } from '../../context/AuthContext';

const menuItems = [
  {
    label: 'Tableau de bord',
    icon: LayoutDashboard,
    page: 'dashboard'
  },
  {
    label: 'Nouvelle analyse',
    icon: ScanLine,
    page: 'analysis'
  },
  {
    label: 'Historique',
    icon: History,
    page: 'history'
  },
  {
    label: 'Cas expérimentaux',
    icon: FolderOpen,
    page: 'experimental-cases'
  },
  {
    label: 'Bibliothèque médicale',
    icon: BookOpen,
    page: 'medical-library'
  },
  {
    label: 'Gestion des utilisateurs',
    icon: Users,
    page: 'user-management'
  },
  {
    label: 'Paramètres',
    icon: Settings,
    disabled: true
  }
];

function Sidebar({ activePage, onNavigate }) {

  const { backend, ai } = useBackendStatus();
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'super_admin';

  const statusConfig = {
    healthy: { text: "Disponible", color: "#16a34a" },     // Vert
    checking: { text: "Vérification...", color: "#d97706" }, // Orange/Jaune
    not_ready: { text: "Initialisation...", color: "#ea580c" }, // Orange
    unavailable: { text: "Indisponible", color: "#dc2626" }, // Rouge
  };
  const currentStatus = statusConfig[backend.status] || statusConfig.unavailable;

  return (
    <aside className="sidebar">

      <div className="sidebar-logo">
        <div className="logo-icon">
          <Activity size={25} />
        </div>

        <div>
          <h2>Radio<span>Diagnostic</span></h2>
          <p>AI MEDICAL PLATFORM</p>
        </div>
      </div>

      <div className="sidebar-section">
        <span className="section-label">MENU PRINCIPAL</span>

        <nav className="sidebar-nav">
          {menuItems
            .filter((item) => {
              if (item.page === 'user-management') {
                return isSuperAdmin;
              }

              return true;
            })
            .map((item) => {
              const Icon = item.icon;

              return (
                <button
                  key={item.label}
                  className={`nav-item ${activePage === item.page ? 'active' : ''
                    }`}
                  onClick={() => {
                    if (!item.disabled) {
                      onNavigate(item.page);
                    }
                  }}
                  disabled={item.disabled}
                  title={item.disabled ? 'Bientôt disponible' : item.label}
                >
                  <Icon size={19} />
                  <span>{item.label}</span>
                </button>
              );
            })}
        </nav>
      </div>

      <div className="sidebar-bottom">
        <div className="sidebar-status">
          <div className="status-indicator"></div>

          <div>
            <strong>Service IA</strong>
            <p style={{ color: currentStatus.color, fontWeight: "500" }}>
              {ai.status === 'checking'
                ? 'Vérification...'
                : ai.status === 'healthy'
                  ? 'Opérationnel'
                  : ai.status === 'not_ready'
                    ? 'Initialisation'
                    : 'Indisponible'} </p>
          </div>
        </div>

        <div className="sidebar-footer">
          <Stethoscope size={18} />
          <span>Powered by GLoRIA</span>
        </div>
      </div>

    </aside>
  );
}

export default Sidebar;
