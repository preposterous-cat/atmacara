"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CircleAlert, Loader2, Send } from "lucide-react";
import { toast } from "sonner";

import { submitSurveyAction } from "@/actions/survey";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { PostEventSurveyView } from "@/services/post-event";
import type { SurveyQuestionView } from "@/services/survey";

type AnswerValue = string | number | null;

function initialAnswers(
  questions: SurveyQuestionView[],
): Record<string, AnswerValue> {
  return Object.fromEntries(
    questions.map((question) => [
      question.id,
      question.type === "TEXT" ? "" : null,
    ]),
  );
}

function isBlank(value: AnswerValue): boolean {
  return value === null || value === undefined || String(value).trim() === "";
}

/**
 * Post-event questionnaire. The server enforces check-in + one-submission-per
 * registration; this form only improves the UX (client-side required hints).
 */
export function SurveyForm({
  registrationId,
  survey,
}: {
  registrationId: string;
  survey: PostEventSurveyView;
}) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Record<string, AnswerValue>>(() =>
    initialAnswers(survey.questions),
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function updateAnswer(questionId: string, value: AnswerValue) {
    setAnswers((previous) => ({ ...previous, [questionId]: value }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submitting) return;

    const missing = survey.questions.find(
      (question) => question.isRequired && isBlank(answers[question.id]),
    );

    if (missing) {
      const message = `Jawaban "${missing.label}" wajib diisi.`;
      setError(message);
      toast.error(message);
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const result = await submitSurveyAction({
        surveyId: survey.id,
        registrationId,
        answers: survey.questions.map((question) => ({
          questionId: question.id,
          value: answers[question.id] ?? null,
        })),
      });

      if (!result.success) {
        setError(result.error);
        toast.error(result.error);
        return;
      }

      toast.success("Terima kasih! Kuesioner berhasil dikirim.");
      router.refresh();
    } catch {
      const message =
        "Tidak dapat menghubungi server. Periksa koneksi lalu coba lagi.";
      setError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {survey.description ? (
        <p className="text-sm whitespace-pre-line text-muted-foreground">
          {survey.description}
        </p>
      ) : null}

      <div className="space-y-5">
        {survey.questions.map((question, index) => (
          <fieldset key={question.id} className="space-y-2">
            <legend className="text-sm leading-snug font-medium">
              {index + 1}. {question.label}
              {question.isRequired ? (
                <span className="ml-1 text-destructive" aria-hidden>
                  *
                </span>
              ) : (
                <span className="ml-1 text-xs font-normal text-muted-foreground">
                  (opsional)
                </span>
              )}
            </legend>

            {question.description ? (
              <p className="text-xs text-muted-foreground">
                {question.description}
              </p>
            ) : null}

            {question.type === "TEXT" ? (
              <Textarea
                value={String(answers[question.id] ?? "")}
                onChange={(event) =>
                  updateAnswer(question.id, event.target.value)
                }
                maxLength={2000}
                rows={3}
                required={question.isRequired}
                placeholder="Tulis jawaban Anda..."
              />
            ) : null}

            {question.type === "RATING" ? (
              <RatingInput
                question={question}
                value={answers[question.id]}
                onChange={(value) => updateAnswer(question.id, value)}
              />
            ) : null}

            {question.type === "CHOICE" ? (
              <div className="space-y-1.5">
                {question.options.map((option) => (
                  <label
                    key={option.value}
                    className="flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors hover:bg-muted/60"
                  >
                    <input
                      type="radio"
                      name={`question-${survey.id}-${question.id}`}
                      value={option.value}
                      checked={answers[question.id] === option.value}
                      onChange={() => updateAnswer(question.id, option.value)}
                      required={question.isRequired}
                      className="accent-primary"
                    />
                    {option.label}
                  </label>
                ))}
              </div>
            ) : null}
          </fieldset>
        ))}
      </div>

      {error ? (
        <Alert variant="destructive">
          <CircleAlert className="size-4" />
          <AlertTitle>Kuesioner belum terkirim</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <Button type="submit" disabled={submitting} className="w-full sm:w-auto">
        {submitting ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <Send className="size-4" />
        )}
        {submitting ? "Mengirim..." : "Kirim kuesioner"}
      </Button>
    </form>
  );
}

function RatingInput({
  question,
  value,
  onChange,
}: {
  question: SurveyQuestionView;
  value: AnswerValue;
  onChange: (value: number) => void;
}) {
  const min = question.minValue ?? 1;
  const max = question.maxValue ?? 5;
  const values = Array.from(
    { length: Math.max(0, max - min + 1) },
    (_, index) => min + index,
  );

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {values.map((score) => {
          const selected = value === score;

          return (
            <button
              key={score}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(score)}
              className={cn(
                "size-9 rounded-lg border text-sm font-medium transition-colors",
                selected
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-background hover:bg-muted",
              )}
            >
              {score}
            </button>
          );
        })}
      </div>
      {question.minLabel || question.maxLabel ? (
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>{question.minLabel ?? min}</span>
          <span>{question.maxLabel ?? max}</span>
        </div>
      ) : null}
    </div>
  );
}
