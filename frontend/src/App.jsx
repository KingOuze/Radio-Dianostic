import {
    BrowserRouter,
    Navigate,
    Route,
    Routes,
    useLocation,
    useNavigate,
    useParams,
    useSearchParams
} from 'react-router';

import { AuthProvider, useAuth } from './context/AuthContext';
import { BackendStatusProvider } from './context/BackendStatusContext';

import Sidebar from './components/layout/Sidebar';
import Header from './components/layout/Header';

import Dashboard from './pages/Dashboard';
import Analysis from './pages/Analysis';
import History from './pages/History';
import HistoryDetail from './pages/HistoryDetail';
import ExperimentalCases from './pages/ExperimentalCases';
import ExperimentalCaseDetail from './pages/ExperimentalCaseDetail';
import MedicalLibrary from './pages/MedicalLibrary';
import Login from './pages/Login';
import UserManagement from './pages/UserManagement';

// Clés de page utilisées par la Sidebar et le Dashboard -> URL.
const PAGE_PATHS = {
    dashboard: '/',
    analysis: '/analyse',
    history: '/historique',
    'experimental-cases': '/cas',
    'medical-library': '/bibliotheque',
    'user-management': '/utilisateurs'
};

// URL courante -> clé de page active dans la Sidebar.
function activePageFromPath(pathname) {
    if (pathname.startsWith('/historique')) return 'history';
    if (pathname.startsWith('/cas')) return 'experimental-cases';
    if (pathname.startsWith('/analyse')) return 'analysis';
    if (pathname.startsWith('/bibliotheque')) return 'medical-library';
    if (pathname.startsWith('/utilisateurs')) return 'user-management';
    return 'dashboard';
}

// Navigation par clé de page, comme avant l'introduction du routeur.
function usePageNavigation() {
    const navigate = useNavigate();

    return page => navigate(PAGE_PATHS[page] ?? '/');
}

// ============================================
// PAGES LIÉES À L'URL
// ============================================

function DashboardRoute() {
    const navigateTo = usePageNavigation();

    return <Dashboard onNavigate={navigateTo} />;
}

// /analyse : analyse libre ; /analyse?cas=12 : analyse rattachée au cas 12.
function AnalysisRoute() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();

    const caseId = searchParams.get('cas');
    const experimentalCaseId = caseId ? Number(caseId) : null;

    return (
        <Analysis
            // Nouveau formulaire si l'on passe d'une analyse libre à une analyse de cas.
            key={experimentalCaseId ?? 'libre'}
            experimentalCaseId={experimentalCaseId}
            onBack={() => navigate(experimentalCaseId ? `/cas/${experimentalCaseId}` : '/')}
            backLabel={
                experimentalCaseId
                    ? 'Retour au cas expérimental'
                    : 'Retour au tableau de bord'
            }
        />
    );
}

function HistoryRoute() {
    const navigate = useNavigate();

    return (
        <History
            onView={id => navigate(`/historique/${id}`)}
            onNewAnalysis={() => navigate('/analyse')}
        />
    );
}

function HistoryDetailRoute() {
    const navigate = useNavigate();
    const { id } = useParams();

    return (
        <HistoryDetail
            analysisId={Number(id)}
            onBack={() => navigate('/historique')}
        />
    );
}

function ExperimentalCasesRoute() {
    const navigate = useNavigate();

    return <ExperimentalCases onView={id => navigate(`/cas/${id}`)} />;
}

function ExperimentalCaseDetailRoute() {
    const navigate = useNavigate();
    const { caseId } = useParams();

    return (
        <ExperimentalCaseDetail
            caseId={Number(caseId)}
            onBack={() => navigate('/cas')}
            onViewAnalysis={id => navigate(`/cas/${caseId}/analyses/${id}`)}
            onNewAnalysis={id => navigate(`/analyse?cas=${id}`)}
        />
    );
}

// Analyse consultée depuis un cas expérimental : le retour ramène au cas.
function CaseAnalysisDetailRoute() {
    const navigate = useNavigate();
    const { caseId, id } = useParams();

    return (
        <HistoryDetail
            analysisId={Number(id)}
            onBack={() => navigate(`/cas/${caseId}`)}
        />
    );
}

// Protection frontend de la gestion des utilisateurs
// (le backend vérifie aussi le rôle avec requireSuperAdmin).
function SuperAdminRoute({ children }) {
    const { user } = useAuth();

    if (user?.role !== 'super_admin') {
        return <Navigate to="/" replace />;
    }

    return children;
}

// ============================================
// APPLICATION
// ============================================

// Application accessible après authentification
function AuthenticatedApp() {
    const location = useLocation();
    const navigateTo = usePageNavigation();

    return (
        <BackendStatusProvider>
            <div className="app-layout">

                <Sidebar
                    activePage={activePageFromPath(location.pathname)}
                    onNavigate={navigateTo}
                />

                <main className="main-content">

                    <Header />

                    <div className="page-container">
                        <Routes>
                            <Route path="/" element={<DashboardRoute />} />
                            <Route path="/analyse" element={<AnalysisRoute />} />
                            <Route path="/historique" element={<HistoryRoute />} />
                            <Route path="/historique/:id" element={<HistoryDetailRoute />} />
                            <Route path="/cas" element={<ExperimentalCasesRoute />} />
                            <Route path="/cas/:caseId" element={<ExperimentalCaseDetailRoute />} />
                            <Route
                                path="/cas/:caseId/analyses/:id"
                                element={<CaseAnalysisDetailRoute />}
                            />
                            <Route path="/bibliotheque" element={<MedicalLibrary />} />
                            <Route
                                path="/utilisateurs"
                                element={
                                    <SuperAdminRoute>
                                        <UserManagement />
                                    </SuperAdminRoute>
                                }
                            />
                            <Route path="*" element={<Navigate to="/" replace />} />
                        </Routes>
                    </div>
                </main>
            </div>
        </BackendStatusProvider>
    );
}

// Vérification de l'authentification
function AppContent() {
    const { loading, isAuthenticated } = useAuth();

    if (loading) {
        return (
            <div className="auth-loading">
                Vérification de la session...
            </div>
        );
    }

    // Non connecté : la page de connexion s'affiche quelle que soit l'URL,
    // qui est conservée pour y revenir après la connexion.
    if (!isAuthenticated) {
        return <Login />;
    }

    return <AuthenticatedApp />;
}

// Point d'entrée
function App() {
    return (
        <BrowserRouter>
            <AuthProvider>
                <AppContent />
            </AuthProvider>
        </BrowserRouter>
    );
}

export default App;
