import { useRef, useState, useEffect } from 'react';

import {
    Upload,
    Image as ImageIcon,
    X,
    Plus,
    Trash2,
    ScanLine,
    LoaderCircle,
    FileImage,
    AlertCircle,
    CheckCircle2,
    ArrowLeft,
    Eye,
    Download
} from 'lucide-react';

import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

import {
    analyzeImage,
    generateAttention,
    getMedicalDescriptions
} from '../services/api';
import AttentionViewer from '../components/attention/AttentionViewer';

const initialDescriptions = [
    'A chest radiograph showing normal lungs.',
    'A chest radiograph showing pleural effusion.',
    'A chest radiograph showing cardiomegaly.',
    'A chest radiograph showing lung opacity.',
    'A chest radiograph showing pulmonary edema.'
];

// Convertit un fichier image en Data URL pour son insertion dans le PDF.
function fileToDataUrl(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(
            new Error('Impossible de lire l’image sélectionnée.')
        );

        reader.readAsDataURL(file);
    });
}

// Charge une image à partir de son URL.
function loadImage(url) {
    return new Promise((resolve, reject) => {
        const image = new Image();

        image.onload = () => resolve(image);
        image.onerror = () => reject(
            new Error('Impossible de charger l’image pour le rapport.')
        );

        image.src = url;
    });
}

// Calcule les dimensions d'une image en respectant ses proportions.
function fitImage(imageWidth, imageHeight, maxWidth, maxHeight) {
    const ratio = Math.min(
        maxWidth / imageWidth,
        maxHeight / imageHeight
    );

    return {
        width: imageWidth * ratio,
        height: imageHeight * ratio
    };
}

function Analysis({ onBack, backLabel = 'Retour au tableau de bord', experimentalCaseId = null }) {
    const fileInputRef = useRef(null);
    const attentionCanvasRef = useRef(null);

    const [file, setFile] = useState(null);
    const [preview, setPreview] = useState(null);
    const [descriptions, setDescriptions] = useState(initialDescriptions);
    const [results, setResults] = useState([]);
    const [analysisDescriptionsSnapshot, setAnalysisDescriptionsSnapshot] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [newDescription, setNewDescription] = useState('');

    // Bibliothèque commune des descriptions médicales
    const [libraryDescriptions, setLibraryDescriptions] = useState([]);
    const [selectedLibraryDescriptionIds, setSelectedLibraryDescriptionIds] = useState([]);
    const [librarySearch, setLibrarySearch] = useState('');
    const [libraryCategory, setLibraryCategory] = useState('');
    const [libraryLoading, setLibraryLoading] = useState(false);
    const [libraryError, setLibraryError] = useState('');

    const [attentionData, setAttentionData] = useState(null);
    const [attentionLoading, setAttentionLoading] = useState(false);
    const [attentionError, setAttentionError] = useState('');
    const [selectedDescription, setSelectedDescription] = useState('');

    const [pdfLoading, setPdfLoading] = useState(false);
    const [pdfError, setPdfError] = useState('');

    useEffect(() => {
        let cancelled = false;

        async function loadMedicalDescriptions() {
            setLibraryLoading(true);
            setLibraryError('');

            try {
                const response = await getMedicalDescriptions();

                if (!cancelled) {
                    setLibraryDescriptions(response.descriptions || []);
                }
            } catch (err) {
                if (!cancelled) {
                    setLibraryError(
                        err.message || 'Impossible de charger la bibliothèque.'
                    );
                }
            } finally {
                if (!cancelled) {
                    setLibraryLoading(false);
                }
            }
        }

        loadMedicalDescriptions();

        return () => {
            cancelled = true;
        };
    }, []);

    const selectedLibraryDescriptions = libraryDescriptions.filter((description) =>
        selectedLibraryDescriptionIds.includes(description.id)
    );

    const allDescriptionsForAnalysis = [
        ...descriptions.map((description) => description.trim()).filter(Boolean),
        ...selectedLibraryDescriptions.map((description) => description.content)
    ];
    const libraryCategories = [
        ...new Set(
            libraryDescriptions
                .map((description) => description.category)
                .filter(Boolean)
        )
    ].sort();

    const filteredLibraryDescriptions = libraryDescriptions.filter((description) => {
        const matchesSearch =
            description.title.toLowerCase().includes(librarySearch.toLowerCase()) ||
            description.content.toLowerCase().includes(librarySearch.toLowerCase());

        const matchesCategory =
            !libraryCategory || description.category === libraryCategory;

        return matchesSearch && matchesCategory;
    });

    function toggleLibraryDescription(id) {
        setSelectedLibraryDescriptionIds((currentIds) =>
            currentIds.includes(id)
                ? currentIds.filter((currentId) => currentId !== id)
                : [...currentIds, id]
        );
    }

    function selectFile(selectedFile) {
        if (!selectedFile) return;

        const allowedTypes = ['image/png', 'image/jpeg'];

        if (!allowedTypes.includes(selectedFile.type)) {
            setError('Format non autorisé. Sélectionnez une image PNG ou JPG.');
            return;
        }

        if (selectedFile.size > 10 * 1024 * 1024) {
            setError('L’image ne doit pas dépasser 10 Mo.');
            return;
        }

        if (preview) {
            URL.revokeObjectURL(preview);
        }

        setFile(selectedFile);
        setPreview(URL.createObjectURL(selectedFile));
        setResults([]);
        setAnalysisDescriptionsSnapshot([]);
        setAttentionData(null);
        setAttentionError('');
        setSelectedDescription('');
        setError('');
        setPdfError('');
    }

    function handleFileChange(event) {
        selectFile(event.target.files?.[0]);
    }

    function handleDrop(event) {
        event.preventDefault();
        selectFile(event.dataTransfer.files?.[0]);
    }

    function removeFile() {
        if (preview) {
            URL.revokeObjectURL(preview);
        }

        setFile(null);
        setPreview(null);
        setResults([]);
        setAnalysisDescriptionsSnapshot([]);
        setAttentionData(null);
        setAttentionError('');
        setSelectedDescription('');
        setPdfError('');

        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    }

    function updateDescription(index, value) {
        setDescriptions((current) =>
            current.map((description, i) =>
                i === index ? value : description
            )
        );
    }

    function addDescription() {
        const value = newDescription.trim();

        if (!value) return;

        setDescriptions((current) => [...current, value]);
        setNewDescription('');
    }

    function removeDescription(index) {
        setDescriptions((current) =>
            current.filter((_, i) => i !== index)
        );
    }

    async function handleAnalyze() {
        const validDescriptions = descriptions
            .map((description) => description.trim())
            .filter(Boolean);

        if (!file) {
            setError('Veuillez sélectionner une radiographie.');
            return;
        }

        if (
            validDescriptions.length === 0 &&
            selectedLibraryDescriptionIds.length === 0
        ) {
            setError('Ajoutez ou sélectionnez au moins une description médicale.');
            return;
        }

        setLoading(true);
        setError('');
        setResults([]);
        setAnalysisDescriptionsSnapshot([]);
        setAttentionData(null);
        setAttentionError('');
        setSelectedDescription('');
        setPdfError('');

        try {
            const response = await analyzeImage(
                file,
                validDescriptions,
                experimentalCaseId,
                selectedLibraryDescriptionIds
            );

            const returnedResults = response.results || [];

            // Conserve les descriptions réellement retournées par le backend.
            setAnalysisDescriptionsSnapshot(
                returnedResults.map((result) => result.description)
            );

            setResults(
                [...returnedResults].sort(
                    (a, b) => b.similarity - a.similarity
                )
            );
        } catch (err) {
            setError(err.message || 'Impossible de réaliser l’analyse.');
        } finally {
            setLoading(false);
        }
    }

    async function handleShowAttention(description) {
        if (!file) {
            setAttentionError('Aucune radiographie sélectionnée.');
            return;
        }

        setSelectedDescription(description);
        setAttentionData(null);
        setAttentionError('');
        setAttentionLoading(true);

        try {
            const response = await generateAttention(file, description);

            setAttentionData(response);
        } catch (err) {
            setAttentionError(
                err.message || 'Impossible de générer les cartes d’attention.'
            );
        } finally {
            setAttentionLoading(false);
        }
    }

    // Génération du rapport PDF.
    async function handleDownloadPdf() {
        if (!file || results.length === 0) {
            setPdfError('Aucun résultat disponible pour générer le rapport.');
            return;
        }

        setPdfLoading(true);
        setPdfError('');

        try {
            const doc = new jsPDF({
                orientation: 'portrait',
                unit: 'mm',
                format: 'a4'
            });

            const pageWidth = doc.internal.pageSize.getWidth();
            const pageHeight = doc.internal.pageSize.getHeight();
            const margin = 15;
            const contentWidth = pageWidth - margin * 2;

            const formattedDate = new Date().toLocaleString('fr-FR', {
                dateStyle: 'long',
                timeStyle: 'short'
            });

            // En-tête du rapport.
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(20);
            doc.setTextColor(33, 111, 202);
            doc.text('RADIO-DIAGNOSTIC', margin, 20);

            doc.setFontSize(13);
            doc.setTextColor(40, 40, 40);
            doc.text('Rapport d’analyse multimodale', margin, 29);

            doc.setDrawColor(33, 111, 202);
            doc.line(margin, 34, pageWidth - margin, 34);

            // Informations générales.
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(9);
            doc.setTextColor(70, 70, 70);

            doc.text(`Date : ${formattedDate}`, margin, 42);
            doc.text(`Fichier : ${file.name}`, margin, 48);
            doc.text('Modèle utilisé : GLoRIA', margin, 54);
            doc.text(
                `Nombre de descriptions comparées : ${results.length}`,
                margin,
                60
            );

            // Image radiographique.
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(12);
            doc.setTextColor(40, 40, 40);
            doc.text('1. Image radiographique', margin, 72);

            const imageData = await fileToDataUrl(file);
            const image = await loadImage(imageData);

            const imageDimensions = fitImage(
                image.naturalWidth,
                image.naturalHeight,
                contentWidth,
                75
            );

            const imageX = (pageWidth - imageDimensions.width) / 2;
            const imageY = 78;

            doc.addImage(
                imageData,
                file.type === 'image/png' ? 'PNG' : 'JPEG',
                imageX,
                imageY,
                imageDimensions.width,
                imageDimensions.height
            );

            let currentY = imageY + imageDimensions.height + 12;

            // Descriptions utilisées.
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(12);
            doc.setTextColor(40, 40, 40);
            doc.text('2. Descriptions médicales comparées', margin, currentY);

            const descriptionRows = analysisDescriptionsSnapshot
                .map((description, index) => [String(index + 1), description]);

            autoTable(doc, {
                startY: currentY + 5,
                head: [['N°', 'Description']],
                body: descriptionRows,
                theme: 'grid',
                margin: {
                    left: margin,
                    right: margin
                },
                styles: {
                    font: 'helvetica',
                    fontSize: 8,
                    cellPadding: 3,
                    overflow: 'linebreak'
                },
                headStyles: {
                    fillColor: [33, 111, 202],
                    textColor: [255, 255, 255]
                },
                columnStyles: {
                    0: { cellWidth: 12 },
                    1: { cellWidth: contentWidth - 12 }
                }
            });

            // Tableau des scores.
            currentY = doc.lastAutoTable.finalY + 12;

            if (currentY > pageHeight - 45) {
                doc.addPage();
                currentY = 20;
            }

            doc.setFont('helvetica', 'bold');
            doc.setFontSize(12);
            doc.setTextColor(40, 40, 40);
            doc.text('3. Résultats de similarité', margin, currentY);

            autoTable(doc, {
                startY: currentY + 5,
                head: [['Rang', 'Description', 'Score de similarité']],
                body: results.map((result, index) => [
                    String(index + 1),
                    result.description,
                    Number(result.similarity).toFixed(6)
                ]),
                theme: 'striped',
                margin: {
                    left: margin,
                    right: margin
                },
                styles: {
                    font: 'helvetica',
                    fontSize: 8,
                    cellPadding: 3,
                    overflow: 'linebreak'
                },
                headStyles: {
                    fillColor: [33, 111, 202],
                    textColor: [255, 255, 255]
                },
                columnStyles: {
                    0: { cellWidth: 15 },
                    1: { cellWidth: contentWidth - 55 },
                    2: { cellWidth: 40 }
                }
            });

            // Interprétation technique.
            currentY = doc.lastAutoTable.finalY + 12;

            if (currentY > pageHeight - 45) {
                doc.addPage();
                currentY = 20;
            }

            doc.setFont('helvetica', 'bold');
            doc.setFontSize(12);
            doc.setTextColor(40, 40, 40);
            doc.text('4. Interprétation technique', margin, currentY);

            const bestResult = results[0];

            doc.setFont('helvetica', 'normal');
            doc.setFontSize(9);
            doc.setTextColor(60, 60, 60);

            const interpretation = [
                `La description présentant le score de similarité le plus élevé est :`,
                `"${bestResult.description}"`,
                `Score obtenu : ${Number(bestResult.similarity).toFixed(6)}.`,
                '',
                'Ce résultat indique une proximité relative entre la représentation',
                'de l’image et celle de la description selon le modèle GLoRIA.'
            ];

            const interpretationLines = doc.splitTextToSize(
                interpretation.join('\n'),
                contentWidth
            );

            doc.text(interpretationLines, margin, currentY + 7);

            currentY += interpretationLines.length * 4 + 15;

            // Carte d'attention, si elle est disponible.
            if (attentionData) {
                doc.addPage();

                doc.setFont('helvetica', 'bold');
                doc.setFontSize(14);
                doc.setTextColor(33, 111, 202);
                doc.text('5. Visualisation de l’attention', margin, 22);

                doc.setFont('helvetica', 'normal');
                doc.setFontSize(9);
                doc.setTextColor(60, 60, 60);

                const attentionDescription = doc.splitTextToSize(
                    `Description associée : ${selectedDescription}`,
                    contentWidth
                );

                doc.text(attentionDescription, margin, 32);

                // Reconstitue l'image avec la superposition de la carte.
                const attentionCanvas = attentionCanvasRef.current;

                if (attentionCanvas) {
                    const compositeCanvas = document.createElement('canvas');
                    compositeCanvas.width = image.naturalWidth;
                    compositeCanvas.height = image.naturalHeight;

                    const context = compositeCanvas.getContext('2d');

                    context.drawImage(
                        image,
                        0,
                        0,
                        compositeCanvas.width,
                        compositeCanvas.height
                    );

                    context.drawImage(
                        attentionCanvas,
                        0,
                        0,
                        compositeCanvas.width,
                        compositeCanvas.height
                    );

                    const compositeData = compositeCanvas.toDataURL('image/png');

                    const attentionDimensions = fitImage(
                        compositeCanvas.width,
                        compositeCanvas.height,
                        contentWidth,
                        155
                    );

                    doc.addImage(
                        compositeData,
                        'PNG',
                        (pageWidth - attentionDimensions.width) / 2,
                        48,
                        attentionDimensions.width,
                        attentionDimensions.height
                    );
                } else {
                    doc.text(
                        'La visualisation de la carte d’attention n’est pas disponible.',
                        margin,
                        48
                    );
                }

                doc.setFontSize(9);
                doc.setTextColor(80, 80, 80);

                const attentionNote = doc.splitTextToSize(
                    'Cette visualisation est exploratoire. Elle ne constitue pas une localisation clinique validée et ne prouve pas la présence d’une anomalie.',
                    contentWidth
                );

                doc.text(attentionNote, margin, 220);
            }

            // Avertissement méthodologique.
            doc.addPage();

            doc.setFont('helvetica', 'bold');
            doc.setFontSize(14);
            doc.setTextColor(33, 111, 202);
            doc.text('Limites et précautions d’interprétation', margin, 25);

            doc.setFont('helvetica', 'normal');
            doc.setFontSize(10);
            doc.setTextColor(55, 55, 55);

            const disclaimer = [
                'Ce rapport est généré dans le cadre d’un système expérimental de recherche',
                'en analyse multimodale d’images radiographiques.',
                '',
                'Les scores présentés correspondent à des mesures de similarité entre',
                'l’image et les descriptions textuelles fournies au modèle GLoRIA.',
                'Ils ne représentent ni des probabilités, ni des niveaux de confiance',
                'diagnostique, ni des diagnostics médicaux.',
                '',
                'Les cartes d’attention, lorsqu’elles sont disponibles, constituent des',
                'visualisations exploratoires du modèle. Elles ne sont pas des preuves',
                'de la présence ou de la localisation d’une pathologie.',
                '',
                'Les résultats doivent être interprétés avec prudence et ne peuvent pas',
                'remplacer l’évaluation d’un professionnel de santé.',
                '',
                'Ce document ne constitue pas un compte rendu radiologique médical.'
            ];

            const disclaimerLines = doc.splitTextToSize(
                disclaimer.join('\n'),
                contentWidth
            );

            doc.text(disclaimerLines, margin, 38);

            // Pied de page.
            const totalPages = doc.internal.getNumberOfPages();

            for (let page = 1; page <= totalPages; page++) {
                doc.setPage(page);

                doc.setFontSize(8);
                doc.setTextColor(130, 130, 130);

                doc.text(
                    'Radio-Diagnostic | Rapport expérimental',
                    margin,
                    pageHeight - 10
                );

                doc.text(
                    `Page ${page} / ${totalPages}`,
                    pageWidth - margin,
                    pageHeight - 10,
                    { align: 'right' }
                );
            }

            const safeFilename = file.name
                .replace(/\.[^/.]+$/, '')
                .replace(/[^a-zA-Z0-9_-]/g, '_');

            doc.save(`rapport_radio_diagnostic_${safeFilename}.pdf`);

        } catch (err) {
            console.error('Erreur génération PDF :', err);
            setPdfError(
                err.message || 'Impossible de générer le rapport PDF.'
            );
        } finally {
            setPdfLoading(false);
        }
    }

    return (
        <div className="analysis-page">

            <section className="welcome-section">
                <div>
                    <span className="welcome-label">ANALYSE MULTIMODALE</span>
                    <h1>Nouvelle analyse</h1>
                    <p>
                        Importez une radiographie thoracique et comparez-la
                        à des descriptions médicales avec GLoRIA.
                    </p>
                </div>

                <div className="welcome-icon">
                    <ScanLine size={38} />
                </div>
            </section>

            <div className="analysis-back">
                <button className="back-button" onClick={onBack}>
                    <ArrowLeft size={17} />
                    {backLabel}
                </button>
            </div>

            <div className="analysis-workspace">

                <section className="analysis-panel">

                    <div className="panel-title">
                        <div className="panel-title-icon">
                            <ImageIcon size={21} />
                        </div>

                        <div>
                            <h2>Image radiographique</h2>
                            <p>Importez une image au format PNG ou JPG.</p>
                        </div>
                    </div>

                    {!preview ? (
                        <div
                            className="upload-zone"
                            onDragOver={(event) => event.preventDefault()}
                            onDrop={handleDrop}
                            onClick={() => fileInputRef.current?.click()}
                        >
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept=".png,.jpg,.jpeg"
                                hidden
                                onChange={handleFileChange}
                            />

                            <div className="upload-icon">
                                <Upload size={30} />
                            </div>

                            <h3>Glissez votre image ici</h3>
                            <p>ou cliquez pour parcourir vos fichiers</p>

                            <span className="upload-format">
                                PNG ou JPG · 10 Mo maximum
                            </span>

                            <button
                                type="button"
                                className="secondary-button"
                                onClick={(event) => {
                                    event.stopPropagation();
                                    fileInputRef.current?.click();
                                }}
                            >
                                <FileImage size={17} />
                                Choisir une image
                            </button>
                        </div>
                    ) : (
                        <div className="image-preview-container">
                            <div className="image-preview">
                                <img src={preview} alt="Radiographie importée" />
                            </div>

                            <div className="selected-file">
                                <div className="selected-file-icon">
                                    <FileImage size={20} />
                                </div>

                                <div className="selected-file-info">
                                    <strong>{file.name}</strong>
                                    <span>
                                        {(file.size / (1024 * 1024)).toFixed(2)} Mo
                                    </span>
                                </div>

                                <button
                                    className="remove-file-button"
                                    onClick={removeFile}
                                    aria-label="Supprimer l’image"
                                >
                                    <X size={18} />
                                </button>
                            </div>
                        </div>
                    )}

                </section>

                <section className="analysis-panel">

                    <div className="panel-title">
                        <div className="panel-title-icon turquoise">
                            <ScanLine size={21} />
                        </div>

                        <div>
                            <h2>Descriptions médicales</h2>
                            <p>
                                Les descriptions seront comparées à l’image par GLoRIA.
                            </p>
                        </div>
                    </div>

                    <div className="description-list">
                        {descriptions.map((description, index) => (
                            <div className="description-item" key={index}>
                                <span className="description-number">
                                    {index + 1}
                                </span>

                                <textarea
                                    value={description}
                                    onChange={(event) =>
                                        updateDescription(index, event.target.value)
                                    }
                                    rows={2}
                                    aria-label={`Description ${index + 1}`}
                                />

                                <button
                                    className="remove-description-button"
                                    onClick={() => removeDescription(index)}
                                    aria-label="Supprimer cette description"
                                >
                                    <Trash2 size={17} />
                                </button>
                            </div>
                        ))}
                    </div>

                    <div className="add-description">
                        <input
                            type="text"
                            placeholder="Ajouter une description médicale..."
                            value={newDescription}
                            onChange={(event) => setNewDescription(event.target.value)}
                            onKeyDown={(event) => {
                                if (event.key === 'Enter') addDescription();
                            }}
                        />

                        <button
                            className="add-description-button"
                            onClick={addDescription}
                            disabled={!newDescription.trim()}
                        >
                            <Plus size={18} />
                            Ajouter
                        </button>
                    </div>
                    <div className="medical-library">
                        <div className="medical-library-heading">
                            <div>
                                <h3>Bibliothèque médicale</h3>
                                <p>Rechercher et sélectionner des descriptions existantes.</p>
                            </div>

                            <span className="library-selection-count">
                                {selectedLibraryDescriptionIds.length} sélectionnée(s)
                            </span>
                        </div>

                        <div className="library-filters">
                            <input
                                type="search"
                                placeholder="Rechercher une description..."
                                value={librarySearch}
                                onChange={(event) => setLibrarySearch(event.target.value)}
                            />

                            <select
                                value={libraryCategory}
                                onChange={(event) => setLibraryCategory(event.target.value)}
                            >
                                <option value="">Toutes les catégories</option>

                                {libraryCategories.map((category) => (
                                    <option key={category} value={category}>
                                        {category}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {libraryLoading && (
                            <p>Chargement de la bibliothèque...</p>
                        )}

                        {libraryError && (
                            <div className="analysis-error">
                                <AlertCircle size={18} />
                                <span>{libraryError}</span>
                            </div>
                        )}

                        {!libraryLoading && !libraryError && (
                            <div className="library-description-list">
                                {filteredLibraryDescriptions.length > 0 ? (
                                    filteredLibraryDescriptions.map((description) => (
                                        <label
                                            className="library-description-item"
                                            key={description.id}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={selectedLibraryDescriptionIds.includes(
                                                    description.id
                                                )}
                                                onChange={() =>
                                                    toggleLibraryDescription(description.id)
                                                }
                                            />

                                            <div>
                                                <strong>{description.title}</strong>
                                                <p>{description.content}</p>
                                                <span>{description.category}</span>
                                            </div>
                                        </label>
                                    ))
                                ) : (
                                    <p>Aucune description trouvée.</p>
                                )}
                            </div>
                        )}
                    </div>

                    <button
                        className="primary-button analyze-button"
                        onClick={handleAnalyze}
                        disabled={loading || !file}
                    >
                        {loading ? (
                            <>
                                <LoaderCircle className="spin" size={19} />
                                Analyse en cours...
                            </>
                        ) : (
                            <>
                                <ScanLine size={19} />
                                Lancer l’analyse
                            </>
                        )}
                    </button>

                    {error && (
                        <div className="analysis-error">
                            <AlertCircle size={18} />
                            <span>{error}</span>
                        </div>
                    )}

                </section>

            </div>

            {results.length > 0 && (
                <section className="analysis-results">

                    <div className="results-heading">
                        <div>
                            <span className="welcome-label">RÉSULTATS DU MODÈLE</span>
                            <h2>Correspondances image-texte</h2>
                            <p>
                                Descriptions classées selon leur score de similarité.
                            </p>
                        </div>

                        <div className="results-success">
                            <CheckCircle2 size={18} />
                            Analyse terminée
                        </div>
                    </div>

                    <div className="results-list">
                        {results.map((result, index) => {
                            const minSimilarity = Math.min(
                                ...results.map((item) => item.similarity)
                            );

                            const maxSimilarity = Math.max(
                                ...results.map((item) => item.similarity)
                            );

                            const barWidth = Math.max(
                                5,
                                ((result.similarity - minSimilarity) /
                                    (maxSimilarity - minSimilarity || 1)) * 100
                            );

                            return (
                                <div className="result-item" key={index}>
                                    <div className="result-rank">
                                        {index + 1}
                                    </div>

                                    <div className="result-description">
                                        <strong>{result.description}</strong>

                                        <div className="result-bar-track">
                                            <div
                                                className="result-bar"
                                                style={{ width: `${barWidth}%` }}
                                            />
                                        </div>
                                    </div>

                                    <div className="result-score">
                                        {Number(result.similarity).toFixed(4)}
                                    </div>

                                    <button
                                        className="attention-action-button"
                                        onClick={() => handleShowAttention(result.description)}
                                        disabled={attentionLoading}
                                        title="Visualiser les cartes d’attention"
                                    >
                                        {attentionLoading &&
                                            selectedDescription === result.description ? (
                                            <LoaderCircle className="spin" size={17} />
                                        ) : (
                                            <Eye size={17} />
                                        )}

                                        <span>Attention</span>
                                    </button>
                                </div>
                            );
                        })}
                    </div>

                    <div className="results-disclaimer">
                        <AlertCircle size={18} />
                        <p>
                            Les scores représentent des similarités entre l’image et les
                            descriptions fournies. Ils ne sont ni des probabilités,
                            ni des diagnostics médicaux. Ces résultats sont expérimentaux
                            et doivent être interprétés avec prudence.
                        </p>
                    </div>

                    <div className="pdf-download-section">
                        <button
                            className="primary-button"
                            onClick={handleDownloadPdf}
                            disabled={pdfLoading || attentionLoading}
                        >
                            {pdfLoading ? (
                                <>
                                    <LoaderCircle className="spin" size={19} />
                                    Génération du rapport...
                                </>
                            ) : (
                                <>
                                    <Download size={19} />
                                    Télécharger le rapport PDF
                                </>
                            )}
                        </button>

                        {pdfError && (
                            <div className="analysis-error">
                                <AlertCircle size={18} />
                                <span>{pdfError}</span>
                            </div>
                        )}
                    </div>

                </section>
            )}

            {attentionLoading && (
                <section className="attention-loading">
                    <LoaderCircle className="spin" size={25} />

                    <div>
                        <strong>Génération des cartes d’attention...</strong>
                        <p>Le modèle GLoRIA traite la description sélectionnée.</p>
                    </div>
                </section>
            )}

            {attentionError && (
                <div className="analysis-error">
                    <AlertCircle size={18} />
                    <span>{attentionError}</span>
                </div>
            )}

            {attentionData && (
                <AttentionViewer
                    ref={attentionCanvasRef}
                    data={attentionData}
                    imageUrl={preview}
                />
            )}

        </div>
    );
}

export default Analysis;