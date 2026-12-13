from contextlib import asynccontextmanager

from fastapi import FastAPI

from ai_service.app.services.gloria_service import get_gloria_service 

from ai_service.app.routes.analysis import router as analysis_router

@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Initialise le modèle GLoRIA au démarrage de l'application.
    """
    print("Initialisation du service GLoRIA...")

    gloria_service = get_gloria_service()
    gloria_service.load_model()

    app.state.gloria_service = gloria_service

    print("Service GLoRIA prêt.")

    yield

    print("Arrêt du service FastAPI.")

#demandes de l'API FastAPI : uvicorn ai_service.app.main:app --host 127.0.0.1 --port 8000
app = FastAPI(
    title="Radio-Diagnostic AI Service",
    description="Service d'analyse image-texte basé sur le modèle GLoRIA.",
    version="1.0.0",
    lifespan=lifespan
)

app.include_router(analysis_router)

@app.get("/api/ai/health")
async def health():
    """Vérifie l'état du service IA."""
    gloria_service = get_gloria_service()

    return {
        "status": "healthy" if gloria_service.model is not None else "not_ready",
        "model": "GLoRIA",
        "device": gloria_service.device
    }
