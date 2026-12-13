import os
import pandas as pd

BASE_PATH = (
    "/home/aldiey/Documents/model fusion/iu_xray/archive/"
    "experiments/robustness_gloria"
)

df = pd.read_csv(
    os.path.join(
        BASE_PATH,
        "evaluation_enriched_audit.csv"
    )
)

for category in ["Pleural effusion", "Pulmonary edema"]:

    print("\n" + "=" * 70)
    print(f"POSITIFS : {category}")
    print("=" * 70)

    positives = df[
        (df["category"] == category) &
        (df["label"] == 1)
    ]

    print(
        positives[
            [
                "uid",
                "label_source",
                "label_reason",
                "evidence_positive",
                "Problems"
            ]
        ].to_string(index=False)
    )