export const API_URL =
    import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

const TOKEN_KEY = 'radio_diagnostic_token';

// Fonction centrale pour les requêtes HTTP
async function apiFetch(url, options = {}) {
    const token = sessionStorage.getItem(TOKEN_KEY);

    const headers = new Headers(options.headers || {});

    if (token) {
        headers.set('Authorization', `Bearer ${token}`);
    }

    // Ne pas définir Content-Type pour FormData :
    // le navigateur doit générer automatiquement la boundary.
    const response = await fetch(url, {
        ...options,
        headers
    });

    return response;
}

// Traitement des réponses
async function handleResponse(response) {
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(
            data.detail ||
            data.message ||
            'Une erreur est survenue lors de la communication avec le serveur.'
        );
    }

    return data;
}

// Récupération sécurisée d'une image avec le JWT
export async function getHistoryImage(id) {
    const response = await apiFetch(
        `${API_URL}/history/${id}/image`
    );

    if (!response.ok) {
        const data = await response.json().catch(() => ({}));

        throw new Error(
            data.message || 'Impossible de charger cette image.'
        );
    }

    const blob = await response.blob();

    return URL.createObjectURL(blob);
}

// ============================================
// GESTION DES UTILISATEURS (SUPER ADMIN)
// ============================================

export async function getUsers() {
    const response = await apiFetch(`${API_URL}/users`);
    return handleResponse(response);
}

export async function getUserById(id) {
    const response = await apiFetch(`${API_URL}/users/${id}`);
    return handleResponse(response);
}

export async function createUser(userData) {
    const response = await apiFetch(`${API_URL}/users`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(userData)
    });

    return handleResponse(response);
}

export async function updateUser(id, userData) {
    const response = await apiFetch(`${API_URL}/users/${id}`, {
        method: 'PUT',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(userData)
    });

    return handleResponse(response);
}

export async function updateUserStatus(id, isActive) {
    const response = await apiFetch(`${API_URL}/users/${id}/status`, {
        method: 'PATCH',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ isActive })
    });

    return handleResponse(response);
}

// ============================================
// ANALYSES
// ============================================

export async function analyzeImage(
    file,
    descriptions,
    experimentalCaseId = null,
    libraryDescriptionIds = []
) {
    const formData = new FormData();

    formData.append('file', file);

    descriptions.forEach((description) => {
        formData.append('descriptions', description);
    });

    if (experimentalCaseId !== null) {
        formData.append('experimentalCaseId', experimentalCaseId);
    }

    if (libraryDescriptionIds.length > 0) {
        formData.append(
            'libraryDescriptionIds',
            JSON.stringify(libraryDescriptionIds)
        );
    }

    const response = await apiFetch(`${API_URL}/analysis/analyze`, {
        method: 'POST',
        body: formData
    });

    return handleResponse(response);
}

// Génération d'une carte d'attention
export async function generateAttention(file, description) {
    const formData = new FormData();

    formData.append('file', file);
    formData.append('description', description);

    const response = await apiFetch(`${API_URL}/analysis/attention`, {
        method: 'POST',
        body: formData
    });

    return handleResponse(response);
}

// ============================================
// HISTORIQUE
// ============================================

export async function getHistory() {
    const response = await apiFetch(`${API_URL}/history`);
    return handleResponse(response);
}

export async function getHistoryById(id) {
    const response = await apiFetch(`${API_URL}/history/${id}`);
    return handleResponse(response);
}

export async function deleteHistory(id) {
    const response = await apiFetch(`${API_URL}/history/${id}`, {
        method: 'DELETE'
    });

    return handleResponse(response);
}

// ============================================
// AVIS DES EXPERTS
// ============================================

export async function getAnalysisFeedback(analysisId) {
    const response = await apiFetch(`${API_URL}/history/${analysisId}/feedback`);
    return handleResponse(response);
}

// verdict : 'pertinent' | 'non_pertinent' | 'incertain'
export async function saveAnalysisFeedback(analysisId, { description, verdict, comment = null }) {
    const response = await apiFetch(`${API_URL}/history/${analysisId}/feedback`, {
        method: 'PUT',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ description, verdict, comment })
    });

    return handleResponse(response);
}

export async function deleteAnalysisFeedback(analysisId, description) {
    const response = await apiFetch(`${API_URL}/history/${analysisId}/feedback`, {
        method: 'DELETE',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ description })
    });

    return handleResponse(response);
}


// ============================================
// CAS EXPÉRIMENTAUX
// ============================================

export async function getExperimentalCases() {
    const response = await apiFetch(`${API_URL}/experimental-cases`);
    return handleResponse(response);
}

export async function createExperimentalCase(caseData) {
    const response = await apiFetch(`${API_URL}/experimental-cases`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(caseData)
    });

    return handleResponse(response);
}

export async function getExperimentalCaseById(id) {
    const response = await apiFetch(`${API_URL}/experimental-cases/${id}`);
    return handleResponse(response);
}

export async function updateExperimentalCase(id, caseData) {
    const response = await apiFetch(`${API_URL}/experimental-cases/${id}`, {
        method: 'PUT',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(caseData)
    });

    return handleResponse(response);
}

export async function deleteExperimentalCase(id) {
    const response = await apiFetch(`${API_URL}/experimental-cases/${id}`, {
        method: 'DELETE'
    });

    return handleResponse(response);
}

// ============================================
// BIBLIOTHÈQUE MÉDICALE COMMUNE
// ============================================

export async function getMedicalDescriptions(search = '', category = '') {
    const params = new URLSearchParams();

    if (search.trim()) {
        params.append('search', search.trim());
    }

    if (category.trim()) {
        params.append('category', category.trim());
    }

    const query = params.toString();

    const response = await apiFetch(
        `${API_URL}/medical-descriptions${query ? `?${query}` : ''}`
    );

    return handleResponse(response);
}

export async function getMedicalDescriptionById(id) {
    const response = await apiFetch(
        `${API_URL}/medical-descriptions/${id}`
    );

    return handleResponse(response);
}

export async function getMedicalDescriptionsByCategory(category) {
    const response = await apiFetch(
        `${API_URL}/medical-descriptions/category/${encodeURIComponent(category)}`
    );

    return handleResponse(response);
}

export async function createMedicalDescription(descriptionData) {
    const response = await apiFetch(`${API_URL}/medical-descriptions`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(descriptionData)
    });

    return handleResponse(response);
}

export async function updateMedicalDescription(id, descriptionData) {
    const response = await apiFetch(
        `${API_URL}/medical-descriptions/${id}`,
        {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(descriptionData)
        }
    );

    return handleResponse(response);
}

export async function deleteMedicalDescription(id) {
    const response = await apiFetch(
        `${API_URL}/medical-descriptions/${id}`,
        {
            method: 'DELETE'
        }
    );

    return handleResponse(response);
}