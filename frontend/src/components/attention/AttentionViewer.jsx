import { forwardRef, useEffect, useRef, useState } from 'react';

import {
  AlertCircle,
  BrainCircuit,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal
} from 'lucide-react';

const AttentionViewer = forwardRef(function AttentionViewer(
  { data, imageUrl },
  forwardedRef
) {
  const canvasRef = useRef(null);

  function setCanvasRef(element) {
    canvasRef.current = element;

    if (typeof forwardedRef === 'function') {
      forwardedRef(element);
    } else if (forwardedRef) {
      forwardedRef.current = element;
    }
  }
  const imageRef = useRef(null);

  const [currentMap, setCurrentMap] = useState(0);
  const [opacity, setOpacity] = useState(55);
  const [imageReady, setImageReady] = useState(false);

  const mapResult = data?.attention_maps?.[0];

  const maps = Array.isArray(mapResult?.attention?.[0])
    ? mapResult.attention[0]
    : [];

  const totalMaps = maps.length;
  const selectedMap = maps[currentMap];

  // Génération de la superposition sur la radiographie.
  useEffect(() => {
    const canvas = canvasRef.current;
    const image = imageRef.current;

    if (
      !canvas ||
      !image ||
      !imageReady ||
      !selectedMap ||
      !image.naturalWidth
    ) {
      return;
    }

    const rows = selectedMap.length;
    const columns = selectedMap[0]?.length || 0;

    if (!rows || !columns) return;

    const values = selectedMap.flat();

    const minValue = Math.min(...values);
    const maxValue = Math.max(...values);
    const range = maxValue - minValue || 1;

    // Création d'une petite image correspondant à la résolution
    // de la carte d'attention (normalement 19 × 19).
    const heatmapCanvas = document.createElement('canvas');

    heatmapCanvas.width = columns;
    heatmapCanvas.height = rows;

    const heatmapContext = heatmapCanvas.getContext('2d');

    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const value = selectedMap[row][column];

        const intensity = Math.min(
          1,
          Math.max(0, (value - minValue) / range)
        );

        // Dégradé bleu -> cyan -> jaune -> rouge.
        const hue = 220 - intensity * 220;

        const alpha = (intensity * opacity) / 100;

        heatmapContext.fillStyle = `hsla(${hue}, 95%, 55%, ${alpha})`;

        heatmapContext.fillRect(
          column,
          row,
          1,
          1
        );
      }
    }

    // Le canvas final possède exactement les dimensions
    // de la radiographie originale.
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;

    const context = canvas.getContext('2d');

    context.clearRect(
      0,
      0,
      canvas.width,
      canvas.height
    );

    context.imageSmoothingEnabled = true;

    context.drawImage(
      heatmapCanvas,
      0,
      0,
      canvas.width,
      canvas.height
    );

  }, [selectedMap, opacity, imageReady]);

  if (!data || !imageUrl) {
    return null;
  }

  if (!Array.isArray(data.attention_maps) || !mapResult) {
    return (
      <div className="attention-error">
        <AlertCircle size={18} />
        <span>Les cartes d'attention reçues sont invalides.</span>
      </div>
    );
  }

  if (!selectedMap) {
    return (
      <div className="attention-error">
        <AlertCircle size={18} />
        <span>Aucune carte d'attention disponible.</span>
      </div>
    );
  }

  const values = selectedMap.flat();

  const mapMax = Math.max(...values);
  const mapMin = Math.min(...values);

  function previousMap() {
    setCurrentMap((current) =>
      current === 0 ? totalMaps - 1 : current - 1
    );
  }

  function nextMap() {
    setCurrentMap((current) =>
      current === totalMaps - 1 ? 0 : current + 1
    );
  }

  return (
    <section className="attention-viewer">

      {/* En-tête */}
      <div className="attention-heading">

        <div className="attention-heading-icon">
          <BrainCircuit size={23} />
        </div>

        <div>
          <span className="welcome-label">
            VISUALISATION GLoRIA
          </span>

          <h2>Attention sur la radiographie</h2>

          <p>
            Description étudiée : {data.description}
          </p>
        </div>

      </div>

      {/* Navigation entre les cartes */}
      <div className="attention-map-navigation">

        <button
          className="attention-nav-button"
          onClick={previousMap}
          aria-label="Carte précédente"
          type="button"
        >
          <ChevronLeft size={20} />
        </button>

        <div className="attention-map-counter">
          <strong>Carte {currentMap + 1}</strong>
          <span>sur {totalMaps}</span>
        </div>

        <button
          className="attention-nav-button"
          onClick={nextMap}
          aria-label="Carte suivante"
          type="button"
        >
          <ChevronRight size={20} />
        </button>

      </div>

      {/* Image et carte d'attention superposées */}
      <div className="attention-overlay-container">

        <div className="attention-overlay-stage">

          <img
            ref={imageRef}
            src={imageUrl}
            alt="Radiographie avec superposition de la carte d'attention"
            onLoad={() => setImageReady(true)}
            onError={() => setImageReady(false)}
          />

          <canvas
            ref={setCanvasRef}
            className="attention-overlay-canvas"
          />

        </div>

        {!imageReady && (
          <div className="attention-error">
            <AlertCircle size={18} />
            <span>Impossible de charger la radiographie.</span>
          </div>
        )}

      </div>

      {/* Réglage de transparence */}
      <div className="attention-opacity-control">

        <div className="attention-opacity-label">
          <SlidersHorizontal size={17} />

          <strong>Intensité de la superposition</strong>

          <span>{opacity}%</span>
        </div>

        <input
          type="range"
          min="0"
          max="100"
          value={opacity}
          onChange={(event) => setOpacity(Number(event.target.value))}
          aria-label="Intensité de la superposition"
        />

        <div className="attention-opacity-legend">
          <span>Image visible</span>
          <span>Attention accentuée</span>
        </div>

      </div>

      {/* Informations sur la carte */}
      <div className="attention-map-information">

        <span>
          Résolution : {selectedMap.length} × {selectedMap[0]?.length}
        </span>

        <span>
          Valeur maximale : {mapMax.toFixed(5)}
        </span>

        <span>
          Valeur minimale : {mapMin.toFixed(5)}
        </span>

      </div>

      {/* Indicateurs des cartes */}
      <div className="attention-map-indicators">

        {maps.map((_, index) => (
          <button
            key={index}
            className={`attention-indicator ${
              currentMap === index ? 'active' : ''
            }`}
            onClick={() => setCurrentMap(index)}
            aria-label={`Afficher la carte ${index + 1}`}
            title={`Carte ${index + 1}`}
            type="button"
          />
        ))}

      </div>

      {/* Légende */}
      <div className="attention-legend">

        <span>Faible attention</span>

        <div className="attention-legend-gradient" />

        <span>Forte attention</span>

      </div>

      {/* Avertissement scientifique */}
      <div className="attention-disclaimer">

        <AlertCircle size={18} />

        <p>
          Cette visualisation représente la distribution spatiale de
          l'attention calculée par GLoRIA pour la comparaison image-texte.
          Les zones colorées indiquent les régions auxquelles le modèle
          accorde davantage d'attention. Elles ne constituent pas des
          localisations médicales validées ni des preuves de présence
          d'une anomalie.
        </p>

      </div>

    </section>
  );
})

export default AttentionViewer;