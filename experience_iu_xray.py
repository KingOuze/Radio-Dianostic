import os
import torch
import pandas as pd
from tqdm.auto import tqdm

from load_gloria import load_gloria_model, calculate_similarity

BASE_PATH = "/home/aldiey/Documents/model fusion/iu_xray/archive"
IMAGE_DIR = os.path.join(BASE_PATH, "images", "images_normalized")
PROJECTIONS_CSV = os.path.join(BASE_PATH, "indiana_projections.csv")
REPORTS_CSV = os.path.join(BASE_PATH, "indiana_reports.csv")
OUTPUT_DIR = os.path.join(BASE_PATH, "experiments", "robustness_gloria")

N_IMAGES = 100
RANDOM_STATE = 42

DESCRIPTIONS = {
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
    os.makedirs(OUTPUT_DIR, exist_ok=True)
    model, device = load_gloria_model()

    # Préparer les 15 formulations
    all_descriptions = [
        {"category": cat, "formulation_id": idx, "description": text}
        for cat, texts in DESCRIPTIONS.items()
        for idx, text in enumerate(texts, start=1)
    ]

    # Chargement et filtrage du dataset IU X-Ray
    print("\nChargement du dataset IU X-Ray...")
    projections = pd.read_csv(PROJECTIONS_CSV)
    reports = pd.read_csv(REPORTS_CSV)

    dataset = projections.merge(
        reports[["uid", "findings", "impression", "Problems", "MeSH"]],
        on="uid",
        how="inner",
    )
    dataset = dataset[dataset["projection"] == "Frontal"].copy()
    dataset = dataset[
        dataset["findings"].fillna("").str.strip().ne("")
        | dataset["impression"].fillna("").str.strip().ne("")
    ].copy()

    dataset["image_path"] = dataset["filename"].apply(
        lambda f: os.path.join(IMAGE_DIR, f)
    )
    dataset = dataset[dataset["image_path"].apply(os.path.isfile)].copy()
    print("Images frontales exploitables :", len(dataset))

    # Échantillonnage
    sample = dataset.sample(
        n=min(N_IMAGES, len(dataset)), random_state=RANDOM_STATE
    ).reset_index(drop=True)

    # Boucle d'évaluation
    print("\n" + "=" * 65)
    print("EXPÉRIENCE DE ROBUSTESSE IMAGE-TEXTE - IU X-RAY")
    print("=" * 65)

    results, errors = [], []

    for _, row in tqdm(sample.iterrows(), total=len(sample), desc="Radiographies"):
        for desc in all_descriptions:
            try:
                score = calculate_similarity(
                    model, row["image_path"], desc["description"], device
                )
                results.append(
                    {
                        "uid": row["uid"],
                        "filename": row["filename"],
                        "category": desc["category"],
                        "formulation_id": desc["formulation_id"],
                        "description": desc["description"],
                        "similarity": score,
                        "findings": row["findings"],
                        "impression": row["impression"],
                        "Problems": row["Problems"],
                        "MeSH": row["MeSH"],
                    }
                )
            except Exception as error:
                errors.append(
                    {
                        "uid": row["uid"],
                        "filename": row["filename"],
                        "category": desc["category"],
                        "formulation": desc["description"],
                        "error": str(error),
                    }
                )

    # Sauvegarde et statistiques
    results_df = pd.DataFrame(results)
    results_df.to_csv(os.path.join(OUTPUT_DIR, "robustness_individual_results.csv"), index=False)

    category_stats = (
        results_df.groupby("category")["similarity"]
        .agg(["count", "mean", "std", "min", "max"])
        .reset_index()
        .sort_values("mean", ascending=False)
    )
    category_stats.to_csv(os.path.join(OUTPUT_DIR, "robustness_category_statistics.csv"), index=False)

    formulation_stats = (
        results_df.groupby(["category", "formulation_id", "description"])["similarity"]
        .agg(["count", "mean", "std", "min", "max"])
        .reset_index()
        .sort_values(["category", "formulation_id"])
    )
    formulation_stats.to_csv(os.path.join(OUTPUT_DIR, "robustness_formulation_statistics.csv"), index=False)

    global_ranking = results_df.sort_values("similarity", ascending=False).reset_index(drop=True)
    global_ranking.insert(0, "rank", range(1, len(global_ranking) + 1))
    global_ranking.to_csv(os.path.join(OUTPUT_DIR, "robustness_global_ranking.csv"), index=False)

    if errors:
        pd.DataFrame(errors).to_csv(os.path.join(OUTPUT_DIR, "robustness_errors.csv"), index=False)

    print("\n" + "=" * 65)
    print("STATISTIQUES PAR CATÉGORIE")
    print("=" * 65)
    print(category_stats.to_string(index=False))

    print(f"\nExpérience terminée ({len(results_df)} comparaisons, {len(errors)} erreurs).")
    if device == "cuda:0":
        print("Mémoire GPU utilisée :", round(torch.cuda.memory_allocated(0) / 1024**3, 2), "GiB")


if __name__ == "__main__":
    main()