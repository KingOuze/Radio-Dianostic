import os
import re
import numpy as np
import pandas as pd

from sklearn.metrics import (
    roc_auc_score,
    average_precision_score,
)

BASE_PATH = "/home/aldiey/Documents/model fusion/iu_xray/archive"

INPUT_CSV = os.path.join(
    BASE_PATH,
    "experiments",
    "robustness_gloria",
    "robustness_individual_results.csv",
)

OUTPUT_DIR = os.path.join(
    BASE_PATH,
    "experiments",
    "evaluation_gloria",
)

# Correspondances entre les termes de Problems et les catégories.
LABEL_TERMS = {
    "Normal lungs": [
        "normal",
    ],
    "Cardiomegaly": [
        "cardiomegaly",
        "cardiac shadow",
    ],
    "Pleural effusion": [
        "pleural effusion",
    ],
    "Pulmonary edema": [
        "pulmonary edema",
        "pulmonary congestion",
    ],
    "Lung opacity": [
        "opacity",
        "airspace disease",
        "infiltrate",
        "pulmonary atelectasis",
        "density",
    ],
}

CATEGORIES = list(LABEL_TERMS.keys())


def parse_problems(value):
    """Transforme Problems en liste de termes normalisés."""

    if pd.isna(value):
        return []

    return [
        term.strip().lower()
        for term in str(value).split(";")
        if term.strip()
    ]


def contains_term(terms, keywords):
    """Vérifie la présence d'un terme dans la liste."""

    return any(
        keyword.lower() in term
        for term in terms
        for keyword in keywords
    )


def get_labels(problems):
    """
    Produit les références :
    1 = positif
    0 = négatif
    NaN = inconnu
    """

    terms = parse_problems(problems)

    if not terms:
        return {category: np.nan for category in CATEGORIES}

    is_normal = "normal" in terms

    labels = {}

    # Anomalies pulmonaires et cardiaques.
    for category in CATEGORIES:

        if category == "Normal lungs":
            continue

        positive = contains_term(
            terms,
            LABEL_TERMS[category]
        )

        if positive:
            labels[category] = 1

        elif is_normal:
            labels[category] = 0

        else:
            labels[category] = np.nan

    # Normal lungs :
    # positif si Problems indique normal et aucune anomalie
    # de nos catégories n'est présente.
    pulmonary_abnormalities = any(
        labels[category] == 1
        for category in CATEGORIES
        if category != "Normal lungs"
    )

    if is_normal and not pulmonary_abnormalities:
        labels["Normal lungs"] = 1

    elif pulmonary_abnormalities:
        labels["Normal lungs"] = 0

    else:
        labels["Normal lungs"] = np.nan

    return labels


def main():

    os.makedirs(OUTPUT_DIR, exist_ok=True)

    print("Chargement des résultats GLoRIA...")

    df = pd.read_csv(INPUT_CSV)

    # Vérification des colonnes.
    required_columns = [
        "uid",
        "category",
        "similarity",
        "Problems",
        "findings",
        "impression",
    ]

    missing = [
        column
        for column in required_columns
        if column not in df.columns
    ]

    if missing:
        raise ValueError(
            f"Colonnes manquantes dans le CSV : {missing}"
        )

    # Une seule référence par radiographie.
    reports = df.drop_duplicates(subset="uid").copy()

    # Génération des références.
    label_records = []

    for _, row in reports.iterrows():

        labels = get_labels(row["Problems"])

        record = {
            "uid": row["uid"],
            "filename": row["filename"],
            "Problems": row["Problems"],
            "findings": row["findings"],
            "impression": row["impression"],
        }

        record.update(labels)

        label_records.append(record)

    labels_df = pd.DataFrame(label_records)

    # Moyenne des trois formulations pour chaque catégorie.
    scores_df = (
        df.groupby(["uid", "category"])["similarity"]
        .mean()
        .unstack("category")
        .reset_index()
    )

    scores_df = scores_df.rename(
        columns={
            category: f"{category}_score"
            for category in CATEGORIES
        }
    )

    # Fusion références et scores.
    evaluation_df = labels_df.merge(
        scores_df,
        on="uid",
        how="inner",
    )

    evaluation_df.to_csv(
        os.path.join(OUTPUT_DIR, "evaluation_individual.csv"),
        index=False,
    )

    # Calcul des métriques.
    metrics = []

    print("\nÉVALUATION GLoRIA")
    print("=" * 75)

    for category in CATEGORIES:

        score_column = f"{category}_score"

        valid = evaluation_df[
            evaluation_df[category].notna()
            & evaluation_df[score_column].notna()
        ].copy()

        y_true = valid[category].astype(int)
        y_score = valid[score_column].astype(float)

        positives = int((y_true == 1).sum())
        negatives = int((y_true == 0).sum())

        auc = np.nan
        average_precision = np.nan

        # Les deux classes sont nécessaires pour calculer l'AUC.
        if positives > 0 and negatives > 0:

            auc = roc_auc_score(y_true, y_score)

            average_precision = average_precision_score(
                y_true,
                y_score,
            )

        metrics.append({
            "category": category,
            "n_evaluable": len(valid),
            "positives": positives,
            "negatives": negatives,
            "unknown": int(evaluation_df[category].isna().sum()),
            "roc_auc": auc,
            "average_precision": average_precision,
        })

    metrics_df = pd.DataFrame(metrics)

    metrics_df.to_csv(
        os.path.join(OUTPUT_DIR, "evaluation_metrics.csv"),
        index=False,
    )

    print(metrics_df.to_string(index=False))

    # Distribution des références.
    print("\nDISTRIBUTION DES RÉFÉRENCES")
    print("=" * 75)

    distribution = []

    for category in CATEGORIES:

        distribution.append({
            "category": category,
            "positive": int((evaluation_df[category] == 1).sum()),
            "negative": int((evaluation_df[category] == 0).sum()),
            "unknown": int(evaluation_df[category].isna().sum()),
        })

    distribution_df = pd.DataFrame(distribution)

    distribution_df.to_csv(
        os.path.join(OUTPUT_DIR, "label_distribution.csv"),
        index=False,
    )

    print(distribution_df.to_string(index=False))

    print("\nÉvaluation terminée.")
    print("Résultats enregistrés dans :", OUTPUT_DIR)


if __name__ == "__main__":
    main()