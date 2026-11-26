import { BarChart3, MessageSquareText, Star } from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatDateTime } from "@/lib/format";
import type { SurveyRecap } from "@/services/survey";

const TYPE_LABELS = {
  TEXT: "Teks bebas",
  RATING: "Skala rating",
  CHOICE: "Pilihan tunggal",
} as const;

export function SurveyRecapPanel({
  recap,
  timeZone,
}: {
  recap: SurveyRecap | null;
  timeZone: string;
}) {
  if (!recap) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="size-4 text-primary" />
            Rekapitulasi kuesioner
          </CardTitle>
          <CardDescription>
            Belum ada kuesioner untuk event ini. Simpan pengaturan kuesioner
            terlebih dahulu.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle className="flex items-center gap-2">
          <BarChart3 className="size-4 text-primary" />
          Rekapitulasi kuesioner
        </CardTitle>
        <CardDescription>
          {recap.totalResponses} jawaban dari {recap.checkedInCount} peserta
          yang check-in
          {recap.lastSubmittedAt
            ? ` · terakhir ${formatDateTime(recap.lastSubmittedAt, timeZone)}`
            : ""}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5 pt-4">
        {recap.questions.map((question) => (
          <section
            key={question.id}
            className="space-y-3 rounded-lg border p-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-1">
                <p className="text-sm font-medium">{question.label}</p>
                <p className="text-xs text-muted-foreground">
                  {TYPE_LABELS[question.type]} · {question.answered} jawaban
                </p>
              </div>
              {question.rating ? (
                <div className="flex items-center gap-1 rounded-full bg-muted px-3 py-1 text-sm font-semibold">
                  <Star className="size-3.5 text-saffron" />
                  {question.rating.average.toFixed(1)} / {question.rating.max}
                </div>
              ) : null}
            </div>

            {question.rating ? (
              <div className="space-y-2">
                {question.rating.distribution.map((entry) => {
                  const total = Math.max(1, question.answered);
                  const percent = Math.round((entry.count / total) * 100);

                  return (
                    <div key={entry.value} className="space-y-1">
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>Nilai {entry.value}</span>
                        <span>
                          {entry.count} ({percent}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : null}

            {question.choices ? (
              <div className="space-y-2">
                {question.choices.map((choice) => {
                  const total = Math.max(1, question.answered);
                  const percent = Math.round((choice.count / total) * 100);

                  return (
                    <div key={choice.value} className="space-y-1">
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>{choice.label}</span>
                        <span>
                          {choice.count} ({percent}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : null}

            {question.textAnswers ? (
              question.textAnswers.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Belum ada jawaban teks.
                </p>
              ) : (
                <ul className="space-y-2">
                  {question.textAnswers.map((answer, index) => (
                    <li
                      key={`${index}-${answer.submittedAt}`}
                      className="flex items-start gap-2 rounded-lg bg-muted/40 p-2.5 text-sm"
                    >
                      <MessageSquareText className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                      <span className="min-w-0 whitespace-pre-line">
                        {answer.value}
                      </span>
                    </li>
                  ))}
                </ul>
              )
            ) : null}

            {!question.rating &&
            !question.choices &&
            (!question.textAnswers || question.textAnswers.length === 0) ? (
              <p className="text-xs text-muted-foreground">
                Belum ada jawaban untuk pertanyaan ini.
              </p>
            ) : null}
          </section>
        ))}
      </CardContent>
    </Card>
  );
}
