"use client";

import { useState, useTransition } from "react";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";
import { updateClubSettings } from "@/lib/settings/actions";
import { AI_VOICE_LIMIT, EVALUATION_GUIDE_LIMIT, type ClubSettings } from "@/lib/settings/types";
import { HashtagEditor } from "@/components/posts/hashtag-editor";
import { buttonStyles } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, inputStyles } from "@/components/ui/field";

type AiSettingsFormProps = {
  settings: ClubSettings;
  canEdit: boolean;
};

/** Yapay zekâ üslubu, haber değerlendirme ölçütü, öneri eşiği ve varsayılan hashtag'ler. */
export function AiSettingsForm({ settings, canEdit }: AiSettingsFormProps) {
  const [aiVoice, setAiVoice] = useState(settings.aiVoice);
  const [guide, setGuide] = useState(settings.aiEvaluationGuide);
  const [score, setScore] = useState(settings.recommendedScore);
  const [autoEvaluate, setAutoEvaluate] = useState(settings.autoEvaluate);
  const [hashtags, setHashtags] = useState(settings.defaultHashtags);
  const [result, setResult] = useState<{ error?: string; message?: string } | null>(null);
  const [saving, startSaving] = useTransition();
  const disabled = !canEdit || !settings.stored;

  function save() {
    setResult(null);
    startSaving(async () => {
      setResult(
        await updateClubSettings({
          aiVoice,
          aiEvaluationGuide: guide,
          recommendedScore: score,
          autoEvaluate,
          defaultHashtags: hashtags,
        }),
      );
    });
  }

  return (
    <Card className="lg:col-span-2">
      <CardHeader
        title="Yapay Zekâ ve İçerik"
        description={
          settings.updatedAt
            ? `Son değişiklik: ${formatDate(settings.updatedAt, "dateTime")}`
            : "Taslak hazırlama, metin geliştirme ve haber puanlamada kullanılır."
        }
      />

      {!settings.stored && (
        <p className="mb-4 rounded-lg border border-line bg-subtle px-3 py-2 text-sm text-ink">
          Ayar tablosu henüz kurulmadı; varsayılanlar kullanılıyor. Veritabanı güncellemesi çalıştırılınca kaydedilebilir.
        </p>
      )}
      {settings.stored && !canEdit && (
        <p className="mb-4 rounded-lg border border-line bg-subtle px-3 py-2 text-sm text-muted">
          Bu ayarları yalnızca Ana Admin ve Admin değiştirebilir.
        </p>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <Field
          label="Üslup talimatları"
          htmlFor="ai-voice"
          hint={`${aiVoice.length.toLocaleString("tr-TR")} / ${AI_VOICE_LIMIT.toLocaleString("tr-TR")} · Örn. "Her gönderinin sonunda etkinlik takvimimize davet et." Uydurmama ve kopyalamama kuralları her zaman geçerlidir.`}
        >
          <textarea
            id="ai-voice"
            value={aiVoice}
            onChange={(event) => setAiVoice(event.target.value.slice(0, AI_VOICE_LIMIT))}
            rows={6}
            disabled={disabled}
            placeholder="Boş bırakırsan varsayılan kulüp üslubu kullanılır."
            className={cn(inputStyles, "resize-y leading-relaxed")}
          />
        </Field>

        <Field
          label="Haber değerlendirme ölçütü"
          htmlFor="ai-guide"
          hint={`${guide.length.toLocaleString("tr-TR")} / ${EVALUATION_GUIDE_LIMIT.toLocaleString("tr-TR")} · Hangi haberler yüksek, hangileri düşük puan almalı?`}
        >
          <textarea
            id="ai-guide"
            value={guide}
            onChange={(event) => setGuide(event.target.value.slice(0, EVALUATION_GUIDE_LIMIT))}
            rows={6}
            disabled={disabled}
            placeholder="Boş bırakırsan varsayılan ölçüt kullanılır: kariyer, yazılım, yapay zekâ ve fırsat haberleri yüksek; magazin, siyaset ve kripto spekülasyonu düşük."
            className={cn(inputStyles, "resize-y leading-relaxed")}
          />
        </Field>

        <div className="space-y-4">
          <label className="block">
            <span className="flex items-center justify-between text-sm font-medium text-ink">
              Öneri eşiği
              <span className="tabular-nums text-muted">{score} / 10</span>
            </span>
            <input
              type="range"
              min={1}
              max={10}
              step={1}
              value={score}
              disabled={disabled}
              onChange={(event) => setScore(Number(event.target.value))}
              className="mt-2 w-full accent-[#8b654a]"
            />
            <span className="mt-1 block text-xs text-muted">
              Bu puan ve üstünü alan uygun haberler &quot;AI önerileri&quot; filtresinde görünür.
            </span>
          </label>

          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              checked={autoEvaluate}
              disabled={disabled}
              onChange={(event) => setAutoEvaluate(event.target.checked)}
              className="mt-0.5 size-4 accent-accent"
            />
            <span>
              <span className="block text-sm font-medium text-ink">Haberleri otomatik puanla</span>
              <span className="mt-0.5 block text-xs leading-relaxed text-muted">
                Kapatırsan yeni haberler yapay zekâya gönderilmez; ücretsiz kota harcanmaz.
              </span>
            </span>
          </label>
        </div>

        <Field
          label="Varsayılan hashtag'ler"
          htmlFor="default-hashtags"
          hint="İçerik Stüdyosu'nda her yeni gönderiye otomatik eklenir."
        >
          {disabled ? (
            <p className="text-sm text-ink">{hashtags.length > 0 ? hashtags.join(" ") : "—"}</p>
          ) : (
            <HashtagEditor id="default-hashtags" value={hashtags} onChange={setHashtags} />
          )}
        </Field>
      </div>

      {canEdit && settings.stored && (
        <div className="mt-6 flex flex-col items-start gap-2 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-end">
          {result && (
            <p
              role={result.error ? "alert" : "status"}
              className={cn("text-sm", result.error ? "text-[#a2452f]" : "text-[#56703f]")}
            >
              {result.error ?? result.message}
            </p>
          )}
          <button type="button" onClick={save} disabled={saving} className={buttonStyles()}>
            {saving ? "Kaydediliyor…" : "Yapay zekâ ayarlarını kaydet"}
          </button>
        </div>
      )}
    </Card>
  );
}
