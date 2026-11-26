"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ClipboardList,
  Loader2,
  LockKeyhole,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import { saveSurveyAction } from "@/actions/survey";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type {
  SurveyManagerData,
  SurveyQuestionInput,
  SurveyQuestionKind,
} from "@/services/survey";

const QUESTION_TYPE_LABELS: Record<SurveyQuestionKind, string> = {
  TEXT: "Teks bebas",
  RATING: "Skala rating",
  CHOICE: "Pilihan tunggal",
};

function newQuestion(type: SurveyQuestionKind): SurveyQuestionInput {
  if (type === "RATING") {
    return {
      type,
      label: "",
      description: "",
      isRequired: true,
      minValue: 1,
      maxValue: 5,
      minLabel: "Sangat kurang",
      maxLabel: "Sangat baik",
    };
  }

  if (type === "CHOICE") {
    return {
      type,
      label: "",
      description: "",
      isRequired: true,
      options: [{ label: "" }, { label: "" }],
    };
  }

  return {
    type: "TEXT",
    label: "",
    description: "",
    isRequired: true,
  };
}

function toEditableQuestions(data: SurveyManagerData): SurveyQuestionInput[] {
  return data.questions.map((question) => ({
    type: question.type,
    label: question.label,
    description: question.description ?? "",
    isRequired: question.isRequired,
    minValue: question.minValue,
    maxValue: question.maxValue,
    minLabel: question.minLabel,
    maxLabel: question.maxLabel,
    options: question.options.map((option) => ({ label: option.label })),
  }));
}

/**
 * Organizer questionnaire editor. Once responses exist the question set is
 * locked server-side (and here) so the recap stays comparable; title, status
 * and certificate-requirement settings remain editable.
 */
export function SurveyManager({ initial }: { initial: SurveyManagerData }) {
  const router = useRouter();
  const locked = initial.questionsLocked;
  const [title, setTitle] = useState(
    initial.survey?.title ?? `Evaluasi ${initial.event.title}`,
  );
  const [description, setDescription] = useState(
    initial.survey?.description ?? "",
  );
  const [status, setStatus] = useState<"DRAFT" | "ACTIVE" | "CLOSED">(
    initial.survey?.status === "ACTIVE" || initial.survey?.status === "CLOSED"
      ? initial.survey.status
      : "DRAFT",
  );
  const [required, setRequired] = useState(
    initial.survey?.isRequiredForCertificate ?? true,
  );
  const [questions, setQuestions] = useState<SurveyQuestionInput[]>(() =>
    toEditableQuestions(initial),
  );
  const [saving, setSaving] = useState(false);

  function updateQuestion(index: number, patch: Partial<SurveyQuestionInput>) {
    setQuestions((previous) =>
      previous.map((question, questionIndex) =>
        questionIndex === index ? { ...question, ...patch } : question,
      ),
    );
  }

  function updateOption(
    questionIndex: number,
    optionIndex: number,
    label: string,
  ) {
    setQuestions((previous) =>
      previous.map((question, index) => {
        if (index !== questionIndex) return question;

        return {
          ...question,
          options: (question.options ?? []).map((option, currentOption) =>
            currentOption === optionIndex ? { label } : option,
          ),
        };
      }),
    );
  }

  function changeQuestionType(index: number, type: SurveyQuestionKind) {
    const defaults = newQuestion(type);

    setQuestions((previous) =>
      previous.map((question, questionIndex) => {
        if (questionIndex !== index) return question;

        return {
          ...question,
          type,
          ...(type === "RATING"
            ? {
                minValue: question.minValue ?? defaults.minValue,
                maxValue: question.maxValue ?? defaults.maxValue,
                minLabel: question.minLabel ?? defaults.minLabel,
                maxLabel: question.maxLabel ?? defaults.maxLabel,
                options: undefined,
              }
            : {}),
          ...(type === "CHOICE"
            ? {
                options:
                  question.options && question.options.length >= 2
                    ? question.options
                    : defaults.options,
                minValue: null,
                maxValue: null,
                minLabel: null,
                maxLabel: null,
              }
            : {}),
          ...(type === "TEXT"
            ? {
                options: undefined,
                minValue: null,
                maxValue: null,
                minLabel: null,
                maxLabel: null,
              }
            : {}),
        };
      }),
    );
  }

  function addOption(questionIndex: number) {
    setQuestions((previous) =>
      previous.map((question, index) =>
        index === questionIndex && (question.options?.length ?? 0) < 10
          ? { ...question, options: [...(question.options ?? []), { label: "" }] }
          : question,
      ),
    );
  }

  function removeOption(questionIndex: number, optionIndex: number) {
    setQuestions((previous) =>
      previous.map((question, index) => {
        if (index !== questionIndex) return question;

        const options = question.options ?? [];
        if (options.length <= 2) return question;

        return {
          ...question,
          options: options.filter(
            (_option, currentOption) => currentOption !== optionIndex,
          ),
        };
      }),
    );
  }

  async function handleSave() {
    if (saving) return;

    if (!locked && questions.length === 0) {
      toast.error("Tambahkan minimal satu pertanyaan survei.");
      return;
    }

    setSaving(true);

    try {
      const base = {
        eventId: initial.event.id,
        title,
        description: description.trim() || null,
        status,
        isRequiredForCertificate: required,
      };

      const result = await saveSurveyAction(
        locked
          ? base
          : {
              ...base,
              questions: questions.map((question) => ({
                ...question,
                description: question.description?.trim() || null,
              })),
            },
      );

      if (!result.success) {
        toast.error(result.error);
        return;
      }

      toast.success("Pengaturan survei berhasil disimpan.");
      router.refresh();
    } catch {
      toast.error(
        "Tidak dapat menghubungi server. Periksa koneksi lalu coba lagi.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle className="flex items-center gap-2">
          <ClipboardList className="size-4 text-primary" />
          Kuesioner evaluasi
        </CardTitle>
        <CardDescription>
          Pertanyaan yang diisi peserta setelah check-in. Kuesioner berstatus
          aktif dan wajib mengisi sertifikat akan mengunci tombol unduh sampai
          dikirim.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-6 pt-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-lg bg-muted/40 p-3">
            <p className="text-xs text-muted-foreground">Peserta check-in</p>
            <p className="font-heading text-xl font-semibold">
              {initial.checkedInCount}
            </p>
          </div>
          <div className="rounded-lg bg-muted/40 p-3">
            <p className="text-xs text-muted-foreground">Jawaban masuk</p>
            <p className="font-heading text-xl font-semibold">
              {initial.responseCount}
            </p>
          </div>
          <div className="rounded-lg bg-muted/40 p-3">
            <p className="text-xs text-muted-foreground">Status</p>
            <p className="font-heading text-xl font-semibold">
              {status === "ACTIVE"
                ? "Aktif"
                : status === "CLOSED"
                  ? "Ditutup"
                  : "Draft"}
            </p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_10rem]">
          <label className="space-y-1 text-sm">
            <span className="font-medium">Judul kuesioner</span>
            <Input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={200}
            />
          </label>

          <label className="space-y-1 text-sm">
            <span className="font-medium">Status</span>
            <select
              value={status}
              onChange={(event) =>
                setStatus(event.target.value as "DRAFT" | "ACTIVE" | "CLOSED")
              }
              className="h-8 w-full rounded-lg border bg-transparent px-2 text-sm"
            >
              <option value="DRAFT">Draft (belum tampil)</option>
              <option value="ACTIVE">Aktif</option>
              <option value="CLOSED">Ditutup</option>
            </select>
          </label>
        </div>

        <label className="space-y-1 text-sm">
          <span className="font-medium">Deskripsi (opsional)</span>
          <Textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={2000}
            rows={2}
            placeholder="Jelaskan tujuan kuesioner singkat..."
          />
        </label>

        <div className="flex items-start justify-between gap-3 rounded-lg border p-3">
          <div className="space-y-1">
            <Label htmlFor="survey-required">Wajib untuk sertifikat</Label>
            <p className="text-xs text-muted-foreground">
              Peserta harus mengirim kuesioner ini sebelum dapat mengunduh
              sertifikat.
            </p>
          </div>
          <Switch
            id="survey-required"
            checked={required}
            onCheckedChange={setRequired}
          />
        </div>

        {locked ? (
          <Alert>
            <LockKeyhole className="size-4" />
            <AlertTitle>Pertanyaan terkunci</AlertTitle>
            <AlertDescription>
              Sudah ada {initial.responseCount} jawaban masuk, sehingga daftar
              pertanyaan tidak dapat diubah agar rekapitulasi tetap konsisten.
              Anda masih dapat mengubah judul, deskripsi, dan status.
            </AlertDescription>
          </Alert>
        ) : null}

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-medium">
              Pertanyaan ({questions.length}/20)
            </p>
            {!locked ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={questions.length >= 20}
                onClick={() =>
                  setQuestions((previous) => [
                    ...previous,
                    newQuestion("TEXT"),
                  ])
                }
              >
                <Plus className="size-4" />
                Tambah pertanyaan
              </Button>
            ) : null}
          </div>

          {questions.length === 0 ? (
            <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
              Belum ada pertanyaan. Tambahkan pertanyaan pertama Anda.
            </p>
          ) : null}

          {questions.map((question, index) => (
            <div
              key={`${index}-${question.type}`}
              className="space-y-3 rounded-lg border p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-muted-foreground">
                  Pertanyaan {index + 1}
                </p>
                {!locked ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setQuestions((previous) =>
                        previous.filter(
                          (_item, questionIndex) => questionIndex !== index,
                        ),
                      )
                    }
                  >
                    <Trash2 className="size-4" />
                    Hapus
                  </Button>
                ) : (
                  <Badge variant="outline">
                    {QUESTION_TYPE_LABELS[question.type]}
                  </Badge>
                )}
              </div>

              {locked ? (
                <p className="text-sm font-medium">{question.label}</p>
              ) : (
                <>
                  <div className="grid gap-2 sm:grid-cols-[10rem_minmax(0,1fr)]">
                    <select
                      value={question.type}
                      onChange={(event) =>
                        changeQuestionType(
                          index,
                          event.target.value as SurveyQuestionKind,
                        )
                      }
                      className="h-8 rounded-lg border bg-transparent px-2 text-sm"
                    >
                      <option value="TEXT">Teks bebas</option>
                      <option value="RATING">Skala rating</option>
                      <option value="CHOICE">Pilihan tunggal</option>
                    </select>

                    <Input
                      value={question.label}
                      onChange={(event) =>
                        updateQuestion(index, { label: event.target.value })
                      }
                      placeholder="Contoh: Seberapa puas Anda dengan acara ini?"
                      maxLength={300}
                    />
                  </div>

                  <Textarea
                    value={question.description ?? ""}
                    onChange={(event) =>
                      updateQuestion(index, {
                        description: event.target.value,
                      })
                    }
                    rows={2}
                    maxLength={1000}
                    placeholder="Keterangan tambahan (opsional)"
                  />

                  <label className="flex items-center gap-2 text-sm">
                    <Switch
                      checked={question.isRequired}
                      onCheckedChange={(checked) =>
                        updateQuestion(index, { isRequired: checked })
                      }
                    />
                    Wajib diisi
                  </label>

                  {question.type === "RATING" ? (
                    <div className="grid gap-2 sm:grid-cols-4">
                      <label className="space-y-1 text-xs text-muted-foreground">
                        Nilai min.
                        <Input
                          type="number"
                          min={1}
                          max={9}
                          value={question.minValue ?? 1}
                          onChange={(event) =>
                            updateQuestion(index, {
                              minValue: Number(event.target.value),
                            })
                          }
                        />
                      </label>
                      <label className="space-y-1 text-xs text-muted-foreground">
                        Nilai maks.
                        <Input
                          type="number"
                          min={2}
                          max={10}
                          value={question.maxValue ?? 5}
                          onChange={(event) =>
                            updateQuestion(index, {
                              maxValue: Number(event.target.value),
                            })
                          }
                        />
                      </label>
                      <label className="space-y-1 text-xs text-muted-foreground">
                        Label min.
                        <Input
                          value={question.minLabel ?? ""}
                          maxLength={80}
                          onChange={(event) =>
                            updateQuestion(index, {
                              minLabel: event.target.value,
                            })
                          }
                        />
                      </label>
                      <label className="space-y-1 text-xs text-muted-foreground">
                        Label maks.
                        <Input
                          value={question.maxLabel ?? ""}
                          maxLength={80}
                          onChange={(event) =>
                            updateQuestion(index, {
                              maxLabel: event.target.value,
                            })
                          }
                        />
                      </label>
                    </div>
                  ) : null}

                  {question.type === "CHOICE" ? (
                    <div className="space-y-2">
                      <p className="text-xs text-muted-foreground">
                        Opsi jawaban (2–10)
                      </p>
                      {(question.options ?? []).map((option, optionIndex) => (
                        <div key={optionIndex} className="flex items-center gap-2">
                          <Input
                            value={option.label}
                            maxLength={120}
                            placeholder={`Opsi ${optionIndex + 1}`}
                            onChange={(event) =>
                              updateOption(index, optionIndex, event.target.value)
                            }
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            disabled={(question.options?.length ?? 0) <= 2}
                            onClick={() => removeOption(index, optionIndex)}
                            aria-label={`Hapus opsi ${optionIndex + 1}`}
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </div>
                      ))}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={(question.options?.length ?? 0) >= 10}
                        onClick={() => addOption(index)}
                      >
                        <Plus className="size-4" />
                        Tambah opsi
                      </Button>
                    </div>
                  ) : null}
                </>
              )}
            </div>
          ))}
        </div>

        <Button
          type="button"
          onClick={() => void handleSave()}
          disabled={saving}
          className="w-full sm:w-auto"
        >
          {saving ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Save className="size-4" />
          )}
          {saving ? "Menyimpan..." : "Simpan kuesioner"}
        </Button>
      </CardContent>
    </Card>
  );
}
