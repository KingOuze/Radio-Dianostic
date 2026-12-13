import os
import tempfile

from fastapi import APIRouter, File, Form, HTTPException, Request, UploadFile

from ai_service.app.services.gloria_service import get_gloria_service 

router = APIRouter(prefix="/api/ai", tags=["Analyse médicale"])

ALLOWED_EXTENSIONS = {".png", ".jpg", ".jpeg"}


def save_uploaded_image(file: UploadFile) -> str:
    """Enregistre temporairement une image téléversée."""

    extension = os.path.splitext(file.filename or "")[1].lower()

    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Format non autorisé. Utilisez PNG, JPG ou JPEG."
        )

    content = file.file.read()

    if not content:
        raise HTTPException(
            status_code=400,
            detail="Le fichier envoyé est vide."
        )

    temp_file = tempfile.NamedTemporaryFile(
        delete=False,
        suffix=extension
    )

    try:
        temp_file.write(content)
        return temp_file.name
    finally:
        temp_file.close()


# Routes synchrones (def) : FastAPI les exécute dans un pool de threads,
# ce qui évite de bloquer la boucle d'événements pendant l'inférence
# (/api/ai/health reste disponible pendant une analyse).
@router.post("/analyze")
def analyze(
    request: Request,
    file: UploadFile = File(...),
    descriptions: list[str] = Form(...)
):
    """Compare une radiographie à plusieurs descriptions."""

    image_path = None

    try:
        image_path = save_uploaded_image(file)

        service = request.app.state.gloria_service

        results = service.compare_descriptions(
            image_path,
            descriptions
        )

        return {
            "success": True,
            "filename": file.filename,
            "total_descriptions": len(results),
            "results": results
        }

    except HTTPException:
        raise

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Erreur pendant l'analyse : {str(error)}"
        )

    finally:
        if image_path and os.path.exists(image_path):
            os.remove(image_path)


@router.post("/attention")
def attention(
    request: Request,
    file: UploadFile = File(...),
    description: str = Form(...)
):
    """Génère les cartes d'attention image-texte."""

    image_path = None

    try:
        image_path = save_uploaded_image(file)

        service = request.app.state.gloria_service

        results = service.generate_attention(
            image_path,
            description
        )

        return {
            "success": True,
            "filename": file.filename,
            "description": description,
            "attention_maps": results
        }

    except HTTPException:
        raise

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Erreur pendant la génération des cartes : {str(error)}"
        )

    finally:
        if image_path and os.path.exists(image_path):
            os.remove(image_path)
