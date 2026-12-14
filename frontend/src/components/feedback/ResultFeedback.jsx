import { useState } from 'react';

import { MessageSquareText, RefreshCw } from 'lucide-react';

import { VERDICTS, VERDICT_LABELS } from '../../constants/feedbackVerdicts';

import '../../styles/feedback.css';

const COMMENT_MAX_LENGTH = 1000;

/**
 * Avis de l'expert connecté sur un résultat, et avis des autres experts.
 *
 * - cliquer sur un avis l'enregistre ; cliquer à nouveau sur l'avis actif le retire ;
 * - le commentaire nécessite d'avoir choisi un avis.
 */
function ResultFeedback({ myFeedback, otherFeedbacks = [], saving, onSave, onRemove }) {
  const [editingComment, setEditingComment] = useState(false);
  const [comment, setComment] = useState('');

  const currentVerdict = myFeedback?.verdict || null;

  function handleVerdict(verdict) {
    if (saving) return;

    if (verdict === currentVerdict) {
      onRemove();
      setEditingComment(false);
      return;
    }

    onSave({ verdict, comment: myFeedback?.comment ?? null });
  }

  function openComment() {
    setComment(myFeedback?.comment || '');
    setEditingComment(true);
  }

  async function saveComment() {
    const saved = await onSave({ verdict: currentVerdict, comment });

    if (saved) {
      setEditingComment(false);
    }
  }

  return (
    <div className="result-feedback">

      <div className="result-feedback-bar">

        <div className="feedback-verdicts" role="group" aria-label="Votre avis sur ce résultat">
          {VERDICTS.map(({ value, label, icon: Icon }) => {
            const active = currentVerdict === value;

            return (
              <button
                key={value}
                type="button"
                className={`feedback-verdict feedback-verdict-${value} ${active ? 'active' : ''}`}
                aria-pressed={active}
                disabled={saving}
                onClick={() => handleVerdict(value)}
                title={active ? 'Cliquer à nouveau pour retirer votre avis' : label}
              >
                <Icon size={14} />
                {label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          className="feedback-comment-toggle"
          disabled={!currentVerdict || saving}
          onClick={openComment}
          title={currentVerdict ? 'Ajouter ou modifier un commentaire' : 'Choisissez d’abord un avis'}
        >
          <MessageSquareText size={14} />
          {myFeedback?.comment ? 'Modifier le commentaire' : 'Commenter'}
        </button>

        {saving && <RefreshCw size={14} className="spin feedback-saving" />}
      </div>

      {myFeedback?.comment && !editingComment && (
        <p className="feedback-comment">« {myFeedback.comment} »</p>
      )}

      {editingComment && (
        <div className="feedback-comment-editor">
          <textarea
            value={comment}
            maxLength={COMMENT_MAX_LENGTH}
            rows={2}
            placeholder="Commentaire facultatif (ex. : silhouette cardiaque à la limite)"
            onChange={event => setComment(event.target.value)}
            autoFocus
          />

          <div className="feedback-comment-actions">
            <span>{comment.length} / {COMMENT_MAX_LENGTH}</span>

            <button
              type="button"
              className="feedback-cancel"
              onClick={() => setEditingComment(false)}
              disabled={saving}
            >
              Annuler
            </button>

            <button
              type="button"
              className="feedback-save"
              onClick={saveComment}
              disabled={saving}
            >
              Enregistrer
            </button>
          </div>
        </div>
      )}

      {otherFeedbacks.length > 0 && (
        <ul className="feedback-others">
          {otherFeedbacks.map(feedback => (
            <li key={feedback.id}>
              <span className={`feedback-chip feedback-chip-${feedback.verdict}`}>
                {VERDICT_LABELS[feedback.verdict]}
              </span>
              <strong>
                {feedback.user
                  ? `${feedback.user.prenom} ${feedback.user.nom}`
                  : 'Autre expert'}
              </strong>
              {feedback.comment && <em>« {feedback.comment} »</em>}
            </li>
          ))}
        </ul>
      )}

    </div>
  );
}

export default ResultFeedback;
