"""
Module de compatibilité pour les scripts de recherche (test_inference.py,
experience_iu_xray.py, ...).

Le code a été déplacé dans ai_service/app/services/gloria_loader.py.
"""

from ai_service.app.services.gloria_loader import (  # noqa: F401
    DEFAULT_BERT_PATH,
    DEFAULT_CHECKPOINT_PATH,
    calculate_similarity,
    load_gloria_model,
    prepare_inputs,
)
