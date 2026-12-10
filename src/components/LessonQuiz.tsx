'use client';

import { useState, type FormEvent } from 'react';
import { scoreQuiz } from '@/lib/quiz/scoreQuiz';
import type { Quiz } from '@/lib/models/types';

export default function LessonQuiz({
  quiz,
  savedScore,
  minScore,
  canSubmit,
  onSubmit,
}: {
  quiz: Quiz;
  savedScore: number | undefined;
  minScore: number;
  canSubmit: boolean;
  onSubmit: (score: number) => Promise<void>;
}) {
  const [answers, setAnswers] = useState<number[]>([]);
  const [open, setOpen] = useState(savedScore === undefined);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const allAnswered = quiz.questions.every((_, i) => answers[i] !== undefined);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await onSubmit(scoreQuiz(quiz, answers));
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el puntaje');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div style={{ margin: '24px 0' }}>
      <h2>Quiz</h2>
      {savedScore !== undefined && (
        <p className="alert alert-info" role="status">
          Obtuviste {savedScore}%. Mínimo requerido: {minScore}%.{' '}
          {savedScore >= minScore ? 'Aprobado ✓' : 'No aprobado'}
        </p>
      )}
      {open ? (
        <form onSubmit={handleSubmit}>
          {quiz.questions.map((question, qIndex) => (
            <fieldset key={qIndex} style={{ marginBottom: 16 }}>
              <legend>{question.text}</legend>
              {question.options.map((option, oIndex) => (
                <label key={oIndex} style={{ display: 'block' }}>
                  <input
                    type="radio"
                    name={`${quiz.id}-${qIndex}`}
                    checked={answers[qIndex] === oIndex}
                    onChange={() => {
                      const next = [...answers];
                      next[qIndex] = oIndex;
                      setAnswers(next);
                    }}
                  />{' '}
                  {option}
                </label>
              ))}
            </fieldset>
          ))}
          <button type="submit" className="btn btn-primary" disabled={!canSubmit || !allAnswered || saving}>
            {saving ? 'Enviando...' : 'Enviar'}
          </button>
        </form>
      ) : (
        <button
          className="btn btn-secondary"
          onClick={() => {
            setAnswers([]);
            setOpen(true);
          }}
        >
          Volver a intentar
        </button>
      )}
      {error && (
        <p className="alert alert-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
