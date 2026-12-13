import os
import threading

import torch
import torch.nn.functional as F

from ai_service.app.services.gloria_loader import load_gloria_model, prepare_inputs

# Nombre maximal de descriptions encodées en un seul passage (mémoire GPU).
TEXT_BATCH_SIZE = int(os.environ.get("GLORIA_TEXT_BATCH_SIZE", "32"))


class GloriaService:
    """
    Service chargé de gérer les opérations d'inférence GLoRIA.

    Les routes FastAPI s'exécutent dans un pool de threads : le verrou
    garantit qu'une seule inférence utilise le modèle à la fois.
    """

    def __init__(self):
        self.model = None
        self.device = None
        self._lock = threading.Lock()

    def load_model(self):
        """Charge le modèle GLoRIA une seule fois."""
        with self._lock:
            if self.model is None:
                self.model, self.device = load_gloria_model()

    def compare_descriptions(
        self,
        image_path: str,
        descriptions: list[str]
    ) -> list[dict]:
        """
        Compare une radiographie à plusieurs descriptions médicales.

        L'image est encodée une seule fois, puis les descriptions sont
        encodées par lots de TEXT_BATCH_SIZE.
        """

        if self.model is None:
            raise RuntimeError("Le modèle GLoRIA n'est pas chargé.")

        descriptions = [d for d in descriptions if d.strip()]

        if not descriptions:
            raise ValueError("Au moins une description est nécessaire.")

        with self._lock, torch.inference_mode():
            imgs = self.model.process_img(image_path, self.device)
            _, img_emb_g = self.model.image_encoder_forward(imgs)

            similarities = []

            for start in range(0, len(descriptions), TEXT_BATCH_SIZE):
                batch = descriptions[start:start + TEXT_BATCH_SIZE]

                text = self.model.process_text(batch, self.device)
                caption_ids = text["caption_ids"]
                attention_mask = text["attention_mask"]
                token_type_ids = text["token_type_ids"]

                # process_text retire la dimension de lot pour un seul texte.
                if caption_ids.ndim == 1:
                    caption_ids = caption_ids.unsqueeze(0)
                    attention_mask = attention_mask.unsqueeze(0)
                    token_type_ids = token_type_ids.unsqueeze(0)

                _, text_emb_g, _ = self.model.text_encoder_forward(
                    caption_ids,
                    attention_mask,
                    token_type_ids
                )

                # img_emb_g : [1, D], text_emb_g : [N, D] -> [N]
                similarities.extend(
                    F.cosine_similarity(img_emb_g, text_emb_g, dim=1).tolist()
                )

        results = []

        for description, similarity in zip(descriptions, similarities):
            if not torch.isfinite(torch.tensor(similarity)):
                raise ValueError(f"Score non fini pour : {description}")

            results.append({
                "description": description,
                "similarity": similarity
            })

        # Classement décroissant.
        results.sort(
            key=lambda item: item["similarity"],
            reverse=True
        )

        return results

    def generate_attention(
        self,
        image_path: str,
        description: str
    ) -> list[dict]:
        """
        Génère les cartes d'attention pour une image et une description.
        """

        if self.model is None:
            raise RuntimeError("Le modèle GLoRIA n'est pas chargé.")

        with self._lock, torch.inference_mode():
            imgs = self.model.process_img(image_path, self.device)

            inputs = prepare_inputs(
                self.model,
                imgs,
                description,
                self.device
            )

            img_emb_l, _, text_emb_l, _, sents = self.model(inputs)

            attn_maps = self.model.get_attn_maps(
                img_emb_l,
                text_emb_l,
                sents
            )

        results = []

        for i, attention in enumerate(attn_maps):
            words = [
                word for word in sents[i]
                if not word.startswith("[")
            ]

            if isinstance(attention, torch.Tensor):
                attention_data = attention.detach().cpu().tolist()
                attention_shape = list(attention.shape)
            else:
                attention_data = attention.tolist()
                attention_shape = list(attention.shape)

            results.append({
                "words": words,
                "shape": attention_shape,
                "attention": attention_data
            })

        return results


_service = GloriaService()


def get_gloria_service():
    """Retourne l'instance unique du service GLoRIA."""
    return _service