import os
import cv2
import torch
import torch.nn.functional as F

from load_gloria import load_gloria_model, prepare_inputs

IMAGE_PATH = "/home/aldiey/Documents/projet/Radio-Dianostic/1_IM-0001-4001.dcm.png"
SAMPLE_TEXT = "A chest radiograph showing the lungs, heart, and mediastinum."

CATEGORIES = {
    "Normal lungs": [
        "A chest radiograph showing normal lungs.",
        "The lungs appear clear on this chest X-ray.",
        "No significant pulmonary abnormality is described.",
    ],
    "Cardiomegaly": [
        "A chest radiograph showing cardiomegaly.",
        "The heart appears enlarged on this chest X-ray.",
        "An enlarged cardiac silhouette is visible.",
    ],
    "Pleural effusion": [
        "A chest radiograph showing pleural effusion.",
        "Fluid is present in the pleural space.",
        "The radiograph demonstrates pleural fluid accumulation.",
    ],
    "Pulmonary edema": [
        "A chest radiograph showing pulmonary edema.",
        "The lungs show signs of pulmonary fluid accumulation.",
        "There are findings suggestive of pulmonary edema.",
    ],
    "Lung opacity": [
        "A chest radiograph showing lung opacity.",
        "An abnormal opacity is visible in the lungs.",
        "The radiograph demonstrates pulmonary opacities.",
    ],
}


def main():
    model, device = load_gloria_model()

    # ------------------------------------------------------------
    # 1. PREMIER TEST D'INFÉRENCE ET CARTES D'ATTENTION
    # ------------------------------------------------------------
    print("\n" + "=" * 60)
    print("PREMIER TEST D'INFÉRENCE")
    print("=" * 60)

    if not os.path.isfile(IMAGE_PATH):
        raise FileNotFoundError(IMAGE_PATH)

    image = cv2.imread(IMAGE_PATH, cv2.IMREAD_GRAYSCALE)
    if image is None:
        raise ValueError("Impossible de lire l'image.")

    print("Image :", IMAGE_PATH, "| Dimensions :", image.shape)

    imgs = model.process_img(IMAGE_PATH, device)
    inputs = prepare_inputs(model, imgs, SAMPLE_TEXT, device)

    with torch.inference_mode():
        img_emb_l, img_emb_g, text_emb_l, text_emb_g, sents = model(inputs)
        attn_maps = model.get_attn_maps(img_emb_l, text_emb_l, sents)

    print("\n===== CARTES D'ATTENTION =====")
    for i, attention in enumerate(attn_maps):
        words = [w for w in sents[i] if not w.startswith("[")]
        print(f"Description {i + 1} : Forme {tuple(attention.shape)} | Mots : {words}")

    # ------------------------------------------------------------
    # 2. EXPÉRIENCE DE ROBUSTESSE SUR L'IMAGE UNIQUE
    # ------------------------------------------------------------
    print("\n" + "=" * 65)
    print("EXPÉRIENCE DE ROBUSTESSE IMAGE-TEXTE (IMAGE UNIQUE)")
    print("=" * 65)

    results = []
    with torch.inference_mode():
        for category, descriptions in CATEGORIES.items():
            print(f"\nCatégorie : {category}")
            category_scores = []

            for description in descriptions:
                inp = prepare_inputs(model, imgs, description, device)
                _, img_g, _, text_g, _ = model(inp)
                similarity = F.cosine_similarity(img_g, text_g, dim=1).item()

                if not torch.isfinite(torch.tensor(similarity)):
                    raise ValueError(f"Score non fini pour : {description}")

                category_scores.append(similarity)
                results.append(
                    {"category": category, "description": description, "similarity": similarity}
                )
                print(f"  {similarity:.4f} | {description}")

            mean_score = sum(category_scores) / len(category_scores)
            std_score = (
                sum((s - mean_score) ** 2 for s in category_scores) / len(category_scores)
            ) ** 0.5
            print(f"  Moyenne : {mean_score:.4f} | Écart-type : {std_score:.4f}")

    results.sort(key=lambda x: x["similarity"], reverse=True)
    print("\n" + "=" * 65)
    print("CLASSEMENT GLOBAL")
    print("=" * 65)
    for rank, res in enumerate(results, start=1):
        print(f"{rank:02d}. {res['similarity']:.4f} | {res['category']} | {res['description']}")


if __name__ == "__main__":
    main()