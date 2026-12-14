import { ThumbsUp, ThumbsDown, CircleHelp } from 'lucide-react';

// Avis possibles d'un expert sur un résultat (mêmes valeurs que le backend).
export const VERDICTS = [
    { value: 'pertinent', label: 'Pertinent', icon: ThumbsUp },
    { value: 'non_pertinent', label: 'Non pertinent', icon: ThumbsDown },
    { value: 'incertain', label: 'Incertain', icon: CircleHelp }
];

export const VERDICT_LABELS = Object.fromEntries(
    VERDICTS.map(verdict => [verdict.value, verdict.label])
);
