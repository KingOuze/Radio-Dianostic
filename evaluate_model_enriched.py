import os
import re
import numpy as np
import pandas as pd

from sklearn.metrics import roc_auc_score, average_precision_score


# ============================================================
# CONFIGURATION
# ============================================================

BASE_PATH = "/home/aldiey/Documents/model fusion/iu_xray/archive"

INPUT_CSV = os.path.join(
    BASE_PATH,
    "experiments",
    "robustness_gloria",
    "robustness_individual_results.csv"
)

OUTPUT_DIR = os.path.join(
    BASE_PATH,
    "experiments",
    "robustness_gloria"
)

CATEGORIES = [
    "Normal lungs",
    "Cardiomegaly",
    "Pleural effusion",
    "Pulmonary edema",
    "Lung opacity"
]

os.makedirs(OUTPUT_DIR, exist_ok=True)


# ============================================================
# VOCABULAIRE DES CATÉGORIES
# ============================================================

ABNORMAL_TERMS = {
    "Cardiomegaly": [
        "cardiomegaly",
        "enlarged heart",
        "enlarged cardiac silhouette",
        "cardiac enlargement"
    ],

    "Pleural effusion": [
        "pleural effusion",
        "pleural effusions"
    ],

    "Pulmonary edema": [
        "pulmonary edema",
        "pulmonary congestion",
        "interstitial edema"
    ],

    "Lung opacity": [
        "opacity",
        "opacities",
        "airspace disease",
        "infiltrate",
        "infiltrates",
        "pulmonary atelectasis",
        "atelectasis",
        "consolidation",
        "consolidations",
        "density"
    ]
}


# Expressions indiquant une absence ou une négation.
NEGATION_BEFORE = re.compile(
    r"\b(?:"
    r"no|not|without|"
    r"absence\s+of|"
    r"negative\s+for|"
    r"free\s+of|"
    r"no\s+evidence\s+of|"
    r"no\s+sign\s+of|"
    r"no\s+signs\s+of"
    r")\b"
    r"(?:[\s,;:]+[\w/-]+){0,8}"
    r"[\s,;:]*$",
    re.IGNORECASE
)

NEGATION_AFTER = re.compile(
    r"^\s*(?:"
    r"is|are|was|were"
    r")?\s*(?:"
    r"not identified|"
    r"not seen|"
    r"not present|"
    r"absent|"
    r"ruled out"
    r")\b",
    re.IGNORECASE
)

# Expressions indiquant une incertitude radiologique.
UNCERTAINTY_PATTERN = re.compile(
    r"\b(?:"
    r"may|might|could|"
    r"possibly|possible|"
    r"questionable|"
    r"cannot\s+exclude|"
    r"can\s+not\s+exclude|"
    r"cannot\s+rule\s+out|"
    r"suggestive\s+of|"
    r"suspicious\s+for|"
    r"potentially"
    r")\b",
    re.IGNORECASE
)

NORMAL_TEXT_PATTERNS = [
    r"\blungs? (?:are|is) clear\b",
    r"\bclear lungs\b",
    r"\bnormal lungs\b",
    r"\bno acute cardiopulmonary abnormality\b",
    r"\bno acute cardiopulmonary disease\b",
    r"\bno significant pulmonary abnormality\b"
]


# ============================================================
# FONCTIONS UTILITAIRES
# ============================================================

def clean_text(value):
    """Convertit une valeur CSV en texte exploitable."""
    if pd.isna(value):
        return ""

    return str(value).strip()


def compile_term(term):
    """Construit une expression régulière avec des limites de mots."""
    escaped = re.escape(term)
    escaped = escaped.replace(r"\ ", r"\s+")

    return re.compile(
        rf"(?<!\w){escaped}(?!\w)",
        re.IGNORECASE
    )


def find_terms(text, terms):
    """Recherche les termes présents dans un texte."""
    found = []

    for term in terms:
        pattern = compile_term(term)

        if pattern.search(text):
            found.append(term)

    return found


def classify_text_mentions(text, terms):
    """
    Recherche les mentions positives, négatives et incertaines.

    Une mention est :
    - positive : anomalie affirmée ;
    - negative : anomalie explicitement niée ;
    - uncertain : anomalie évoquée comme une possibilité.
    """

    positive = []
    negative = []
    uncertain = []

    for term in terms:
        pattern = compile_term(term)

        for match in pattern.finditer(text):

            start = match.start()
            end = match.end()

            # Délimiter la phrase contenant la mention.
            sentence_start = max(
                text.rfind(".", 0, start),
                text.rfind(";", 0, start),
                text.rfind("!", 0, start),
                text.rfind("?", 0, start)
            ) + 1

            sentence_end_candidates = [
                text.find(p, end)
                for p in [".", ";", "!", "?"]
                if text.find(p, end) != -1
            ]

            sentence_end = (
                min(sentence_end_candidates)
                if sentence_end_candidates
                else len(text)
            )

            sentence = text[sentence_start:sentence_end]

            # Contexte précédant et suivant la mention.
            before = text[sentence_start:start]
            after = text[end:sentence_end]

            is_negated_before = bool(
                NEGATION_BEFORE.search(before)
            )

            is_negated_after = bool(
                NEGATION_AFTER.search(after)
            )

            is_uncertain = bool(
                UNCERTAINTY_PATTERN.search(sentence)
            )

            if is_negated_before or is_negated_after:
                negative.append(term)

            elif is_uncertain:
                uncertain.append(term)

            else:
                positive.append(term)

    return (
        list(set(positive)),
        list(set(negative)),
        list(set(uncertain))
    )

# ============================================================
# ÉTIQUETAGE À PARTIR DE PROBLEMS
# ============================================================

def label_from_problems(problems, category):
    """
    Utilise les annotations structurées Problems.

    Retourne :
        label : 1, 0 ou NaN
        reason : justification
    """

    problems = clean_text(problems)

    if not problems:
        return np.nan, "Problems vide"

    normal_found = bool(
        re.search(r"\bnormal\b", problems, re.IGNORECASE)
    )

    abnormal_found = {
        cat: find_terms(problems, terms)
        for cat, terms in ABNORMAL_TERMS.items()
    }

    if category == "Normal lungs":

        all_abnormal = any(abnormal_found.values())

        if normal_found and not all_abnormal:
            return 1, "Problems indique normal"

        if all_abnormal and not normal_found:
            return 0, "Problems indique une anomalie"

        if normal_found and all_abnormal:
            return np.nan, "Contradiction dans Problems"

        return np.nan, "Aucune indication exploitable dans Problems"

    target_terms = abnormal_found[category]

    if target_terms and normal_found:
        return np.nan, "Contradiction dans Problems"

    if target_terms:
        return 1, "Anomalie présente dans Problems : " + ", ".join(target_terms)

    if normal_found:
        return 0, "Problems indique normal"

    return np.nan, "Catégorie non mentionnée dans Problems"


# ============================================================
# ÉTIQUETAGE À PARTIR DES COMPTES RENDUS
# ============================================================

def label_from_reports(findings, impression, category):

    text = (
        clean_text(findings) + " " +
        clean_text(impression)
    ).lower()

    if not text.strip():
        return np.nan, "Aucun texte disponible", "", ""

    if category == "Normal lungs":

        normal_patterns = [
            re.compile(pattern, re.IGNORECASE)
            for pattern in NORMAL_TEXT_PATTERNS
        ]

        normal_mentions = [
            pattern.pattern
            for pattern in normal_patterns
            if pattern.search(text)
        ]

        positive_abnormalities = []
        negative_abnormalities = []

        for terms in ABNORMAL_TERMS.values():

            positive, negative, uncertain = classify_text_mentions(
                text,
                terms
            )

            positive_abnormalities.extend(positive)
            negative_abnormalities.extend(negative)

        if normal_mentions and positive_abnormalities:
            return (
                np.nan,
                "Mentions normales et anormales contradictoires",
                ", ".join(normal_mentions),
                ", ".join(positive_abnormalities)
            )

        if normal_mentions:
            return (
                1,
                "Mention explicite de normalité dans le compte rendu",
                ", ".join(normal_mentions),
                ""
            )

        if positive_abnormalities:
            return (
                0,
                "Anomalie explicitement mentionnée dans le compte rendu",
                "",
                ", ".join(positive_abnormalities)
            )

        return (
            np.nan,
            "Normalité non établie",
            "",
            ", ".join(negative_abnormalities)
        )

    terms = ABNORMAL_TERMS[category]

    positive, negative, uncertain = classify_text_mentions(
        text,
        terms
    )

    if positive and negative:
        return (
            np.nan,
            "Mentions positives et négatives contradictoires",
            ", ".join(positive),
            ", ".join(negative)
        )

    if positive:
        return (
            1,
            "Mention positive dans findings/impression",
            ", ".join(positive),
            ""
        )

    if negative:
        return (
            0,
            "Mention négative dans findings/impression",
            "",
            ", ".join(negative)
        )
        
    if positive and uncertain:
        return (
            np.nan,
            "Présence de mentions affirmées et incertaines",
            ", ".join(positive),
            "Incertaines : " + ", ".join(uncertain)
        )

    if negative and uncertain:
        return (
            np.nan,
            "Présence de mentions négatives et incertaines",
            ", ".join(uncertain),
            ", ".join(negative)
        )
        
    if uncertain:
        return (
            np.nan,
            "Mention incertaine dans findings/impression",
            "Incertaines : " + ", ".join(uncertain),
            ""
        )



    return (
        np.nan,
        "Aucune mention exploitable dans le compte rendu",
        "",
        ""
    )


# ============================================================
# ÉTIQUETAGE FINAL
# ============================================================

def determine_label(row, category):

    # 1. Priorité aux annotations structurées.
    label, reason = label_from_problems(
        row["Problems"],
        category
    )

    if not pd.isna(label):
        return {
            "label": int(label),
            "label_source": "Problems",
            "label_reason": reason,
            "evidence_positive": "",
            "evidence_negative": ""
        }

    # 2. Si Problems ne permet pas de conclure,
    #    examiner findings et impression.
    label, reason, positive, negative = label_from_reports(
        row["findings"],
        row["impression"],
        category
    )

    if not pd.isna(label):
        source = "findings/impression"
        label = int(label)
    else:
        source = "unknown"

    return {
        "label": label,
        "label_source": source,
        "label_reason": reason,
        "evidence_positive": positive,
        "evidence_negative": negative
    }


# ============================================================
# ÉVALUATION
# ============================================================

def main():

    print("=" * 65)
    print("ÉVALUATION ENRICHIE DE GLoRIA")
    print("=" * 65)

    if not os.path.exists(INPUT_CSV):
        raise FileNotFoundError(
            f"Fichier introuvable : {INPUT_CSV}"
        )

    df = pd.read_csv(INPUT_CSV)

    required_columns = [
        "uid",
        "filename",
        "category",
        "similarity",
        "findings",
        "impression",
        "Problems"
    ]

    missing = [
        col for col in required_columns
        if col not in df.columns
    ]

    if missing:
        raise ValueError(
            f"Colonnes manquantes : {missing}"
        )

    print(f"\nNombre de lignes initiales : {len(df)}")

    # Une moyenne des trois formulations par image et catégorie.
    grouped = (
        df.groupby(
            ["uid", "filename", "category"],
            as_index=False
        )
        .agg(
            similarity=("similarity", "mean"),
            findings=("findings", "first"),
            impression=("impression", "first"),
            Problems=("Problems", "first"),
            MeSH=("MeSH", "first")
        )
    )

    print(f"Nombre d'images/catégories : {len(grouped)}")

    # --------------------------------------------------------
    # Attribution des labels
    # --------------------------------------------------------

    records = []

    for _, row in grouped.iterrows():

        category = row["category"]

        if category not in CATEGORIES:
            continue

        result = determine_label(row, category)

        records.append({
            "uid": row["uid"],
            "filename": row["filename"],
            "category": category,
            "similarity": row["similarity"],
            "label": result["label"],
            "label_source": result["label_source"],
            "label_reason": result["label_reason"],
            "evidence_positive": result["evidence_positive"],
            "evidence_negative": result["evidence_negative"],
            "Problems": row["Problems"],
            "MeSH": row["MeSH"]
        })

    evaluation = pd.DataFrame(records)

    # --------------------------------------------------------
    # Distribution des labels
    # --------------------------------------------------------

    distribution = []

    for category in CATEGORIES:

        subset = evaluation[
            evaluation["category"] == category
        ]

        distribution.append({
            "category": category,
            "positive": int((subset["label"] == 1).sum()),
            "negative": int((subset["label"] == 0).sum()),
            "unknown": int(subset["label"].isna().sum()),
            "total": len(subset)
        })

    distribution_df = pd.DataFrame(distribution)

    # --------------------------------------------------------
    # Métriques
    # --------------------------------------------------------

    metrics = []

    for category in CATEGORIES:

        subset = evaluation[
            (evaluation["category"] == category) &
            (evaluation["label"].notna())
        ].copy()

        y_true = subset["label"].astype(int)
        y_score = subset["similarity"].astype(float)

        positives = int((y_true == 1).sum())
        negatives = int((y_true == 0).sum())

        if positives > 0 and negatives > 0:

            roc_auc = roc_auc_score(y_true, y_score)

            average_precision = average_precision_score(
                y_true,
                y_score
            )

        else:
            roc_auc = np.nan
            average_precision = np.nan

        metrics.append({
            "category": category,
            "n_evaluable": len(subset),
            "positives": positives,
            "negatives": negatives,
            "unknown": int(
                (
                    evaluation["category"] == category
                ).sum() - len(subset)
            ),
            "roc_auc": roc_auc,
            "average_precision": average_precision
        })

    metrics_df = pd.DataFrame(metrics)

    # --------------------------------------------------------
    # Sauvegarde
    # --------------------------------------------------------

    evaluation_path = os.path.join(
        OUTPUT_DIR,
        "evaluation_enriched_individual.csv"
    )

    metrics_path = os.path.join(
        OUTPUT_DIR,
        "evaluation_enriched_metrics.csv"
    )

    distribution_path = os.path.join(
        OUTPUT_DIR,
        "evaluation_enriched_label_distribution.csv"
    )

    audit_path = os.path.join(
        OUTPUT_DIR,
        "evaluation_enriched_audit.csv"
    )

    evaluation.to_csv(
        evaluation_path,
        index=False
    )

    metrics_df.to_csv(
        metrics_path,
        index=False
    )

    distribution_df.to_csv(
        distribution_path,
        index=False
    )

    # Fichier d'audit : origine et justification des labels.
    evaluation[
        [
            "uid",
            "filename",
            "category",
            "label",
            "label_source",
            "label_reason",
            "evidence_positive",
            "evidence_negative",
            "Problems"
        ]
    ].to_csv(
        audit_path,
        index=False
    )

    # --------------------------------------------------------
    # Affichage
    # --------------------------------------------------------

    print("\nDISTRIBUTION DES LABELS")
    print("=" * 65)
    print(distribution_df.to_string(index=False))

    print("\nMÉTRIQUES D'ÉVALUATION")
    print("=" * 65)
    print(metrics_df.to_string(index=False))

    print("\nFICHIERS GÉNÉRÉS")
    print("=" * 65)

    print(evaluation_path)
    print(metrics_path)
    print(distribution_path)
    print(audit_path)

    print("\nÉvaluation terminée.")


if __name__ == "__main__":
    main()