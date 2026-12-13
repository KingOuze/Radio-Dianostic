"""
Chargement du modèle GLoRIA et préparation des entrées.

Utilisé par le service FastAPI et par les scripts de recherche
(via le module de compatibilité load_gloria.py à la racine).
"""
import os
import gc
import copy
from collections import defaultdict
from typing import Any

import torch
import torch.nn.functional as F
from omegaconf import DictConfig
from omegaconf.nodes import AnyNode
from omegaconf.base import ContainerMetadata, Metadata
from pytorch_lightning.callbacks import ModelCheckpoint, EarlyStopping
from gloria import builder

# Empêcher tout téléchargement depuis Hugging Face
os.environ["HF_HUB_OFFLINE"] = "1"
os.environ["TRANSFORMERS_OFFLINE"] = "1"

# Chemins configurables par variables d'environnement.
# Les valeurs par défaut correspondent au poste de développement d'origine.
DEFAULT_CHECKPOINT_PATH = os.environ.get(
    "GLORIA_CHECKPOINT_PATH",
    "/home/aldiey/Documents/model fusion/pretrained/chexpert_resnet50.ckpt",
)
DEFAULT_BERT_PATH = os.environ.get(
    "GLORIA_BERT_PATH",
    "/home/aldiey/.cache/huggingface/hub/"
    "models--emilyalsentzer--Bio_ClinicalBERT/"
    "snapshots/d5892b39a4adaed74b92212a44081509db72f87b",
)


def load_gloria_model(
    checkpoint_path: str = DEFAULT_CHECKPOINT_PATH,
    bert_local_path: str = DEFAULT_BERT_PATH,
    device: str | None = None,
):
    """Charge et prépare le modèle GLoRIA en mode évaluation."""
    if device is None:
        device = "cuda:0" if torch.cuda.is_available() else "cpu"

    print("=" * 60)
    print("CHARGEMENT DE GLoRIA")
    print("=" * 60)
    print("Périphérique :", device)
    if device == "cuda:0":
        print("GPU :", torch.cuda.get_device_name(0))

    if not os.path.isfile(checkpoint_path):
        raise FileNotFoundError(
            f"Checkpoint introuvable : {checkpoint_path} "
            "(définir GLORIA_CHECKPOINT_PATH)"
        )
    if not os.path.isdir(bert_local_path):
        raise FileNotFoundError(
            f"Bio_ClinicalBERT introuvable : {bert_local_path} "
            "(définir GLORIA_BERT_PATH)"
        )

    allowed_globals = [
        DictConfig,
        AnyNode,
        ContainerMetadata,
        Metadata,
        ModelCheckpoint,
        EarlyStopping,
        Any,
        dict,
        defaultdict,
    ]

    with torch.serialization.safe_globals(allowed_globals):
        checkpoint = torch.load(
            checkpoint_path, map_location="cpu", weights_only=True
        )

    cfg = copy.deepcopy(checkpoint["hyper_parameters"])
    cfg.model.vision.pretrained = False
    cfg.model.text.bert_type = bert_local_path

    model = builder.build_gloria_model(cfg)
    model.img_encoder.cfg = cfg

    # Nettoyage des clés du state_dict
    fixed_state_dict = {
        (k[len("gloria.") :] if k.startswith("gloria.") else k): v
        for k, v in checkpoint["state_dict"].items()
    }

    result = model.load_state_dict(fixed_state_dict, strict=True)
    print("Poids chargés. Manquants :", result.missing_keys, "| Inattendus :", result.unexpected_keys)

    del checkpoint, fixed_state_dict
    gc.collect()

    model = model.to(device)
    model.eval()

    if device == "cuda:0":
        print("Mémoire GPU utilisée :", round(torch.cuda.memory_allocated(0) / 1024**3, 2), "GiB")

    return model, device


def prepare_inputs(model, imgs: torch.Tensor, text: str, device: str) -> dict:
    """Prépare le dictionnaire d'entrée pour une image déjà prétraitée et un texte."""
    text_data = model.process_text(text, device)

    caption_ids = text_data["caption_ids"]
    attention_mask = text_data["attention_mask"]
    token_type_ids = text_data["token_type_ids"]

    if caption_ids.ndim == 1:
        caption_ids = caption_ids.unsqueeze(0)
    if attention_mask.ndim == 1:
        attention_mask = attention_mask.unsqueeze(0)
    if token_type_ids.ndim == 1:
        token_type_ids = token_type_ids.unsqueeze(0)

    return {
        "imgs": imgs,
        "caption_ids": caption_ids,
        "attention_mask": attention_mask,
        "token_type_ids": token_type_ids,
    }


def calculate_similarity(model, image_path: str, text: str, device: str) -> float:
    """Calcule la similarité cosinus globale entre une image et un texte."""
    imgs = model.process_img(image_path, device)
    inputs = prepare_inputs(model, imgs, text, device)

    with torch.inference_mode():
        _, img_emb_g, _, text_emb_g, _ = model(inputs)

    similarity = F.cosine_similarity(img_emb_g, text_emb_g, dim=1)
    return similarity.item()