"use client";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import type {
  CompaniesHouseAdvancedItem,
  CompaniesHouseAdvancedResponse,
} from "@/lib/companies-house-types";
import { useCallback, useEffect, useMemo, useState } from "react";

const REFRESH_MS = 15 * 60 * 1000;
const MIN_SIC_DIGITS = 4;

function formatAddress(item: CompaniesHouseAdvancedItem): string {
  const a = item.registered_office_address;
  if (!a) return "—";
  const parts = [a.address_line_1, a.locality, a.postal_code, a.country].filter(
    Boolean,
  );
  return parts.length ? parts.join(", ") : "—";
}

function formatTime(d: Date): string {
  return d.toLocaleString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    day: "2-digit",
    month: "2-digit",
  });
}

function formatCountdown(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function CompaniesMonitor() {
  const [sicInput, setSicInput] = useState("");
  const normalizedSic = useMemo(
    () => sicInput.trim().replaceAll(/\D/g, ""),
    [sicInput],
  );
  const canSearch = normalizedSic.length >= MIN_SIC_DIGITS;

  const [data, setData] = useState<CompaniesHouseAdvancedResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFetchAt, setLastFetchAt] = useState<Date | null>(null);
  const [secondsToNext, setSecondsToNext] = useState<number | null>(null);

  const load = useCallback(async () => {
    if (normalizedSic.length < MIN_SIC_DIGITS) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/companies/search?sic=${encodeURIComponent(normalizedSic)}&items_per_page=20`,
      );
      const json = (await res.json()) as
        | CompaniesHouseAdvancedResponse
        | { error?: string; detail?: string };

      if (!res.ok) {
        const msg =
          typeof json === "object" && json && "error" in json && json.error
            ? String(json.error)
            : `Ошибка ${res.status}`;
        setData(null);
        setError(msg);
        return;
      }

      setData(json as CompaniesHouseAdvancedResponse);
      setLastFetchAt(new Date());
    } catch (e) {
      setData(null);
      setError(e instanceof Error ? e.message : "Сбой сети");
    } finally {
      setLoading(false);
    }
  }, [normalizedSic]);

  useEffect(() => {
    if (!canSearch) {
      queueMicrotask(() => {
        setData(null);
        setLastFetchAt(null);
        setError(null);
      });
      return;
    }
    let active = true;
    queueMicrotask(() => {
      if (active) void load();
    });
    const interval = setInterval(() => {
      if (active) void load();
    }, REFRESH_MS);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [load, canSearch]);

  useEffect(() => {
    const tick = () => {
      if (lastFetchAt === null) {
        setSecondsToNext(null);
        return;
      }
      const left = Math.max(
        0,
        Math.ceil((lastFetchAt.getTime() + REFRESH_MS - Date.now()) / 1000),
      );
      setSecondsToNext(left);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [lastFetchAt]);

  const items = data?.items ?? [];
  const totalHits = data?.hits;

  function handleManualRefresh() {
    if (normalizedSic.length < MIN_SIC_DIGITS) {
      setError(
        `Введите код UK SIC 2007 (не меньше ${MIN_SIC_DIGITS} цифр), например 62020.`,
      );
      setData(null);
      return;
    }
    void load();
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-4 py-10 sm:px-6">
      <Card>
        <CardHeader className="border-b">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <CardTitle className="text-base">Поиск по SIC</CardTitle>
              <CardDescription>
                Обычно 5 цифр (например 47910, 62020). Допускаются только цифры.
              </CardDescription>
              <div className="flex flex-col gap-2 pt-1">
                <Label htmlFor="sic-code">Код SIC</Label>
                <Input
                  id="sic-code"
                  name="sic"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="62020"
                  value={sicInput}
                  onChange={(e) => setSicInput(e.target.value)}
                  className="max-w-xs"
                  aria-invalid={sicInput.length > 0 && !canSearch}
                />
              </div>
            </div>
            <div className="flex shrink-0 flex-col gap-2 sm:items-end">
              <Button
                type="button"
                onClick={handleManualRefresh}
                disabled={loading}
                size="lg"
                className="w-full sm:w-auto cursor-pointer"
              >
                {loading ? "Загрузка…" : "Обновить сейчас"}
              </Button>
              <div className="text-muted-foreground text-right text-xs">
                {lastFetchAt && (
                  <div>Последнее обновление: {formatTime(lastFetchAt)}</div>
                )}
                {secondsToNext !== null && lastFetchAt !== null && canSearch && (
                  <div>
                    Следующее автообновление через {formatCountdown(secondsToNext)}
                  </div>
                )}
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-6">
          {error && (
            <Alert variant="destructive" className="mb-6">
              <AlertTitle>Ошибка</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {!canSearch && (
            <p className="text-muted-foreground rounded-lg border border-dashed py-8 text-center text-sm">
              Введите код SIC — список компаний появится после первого успешного
              запроса.
            </p>
          )}

          {canSearch && !error && (
            <div className="flex flex-col gap-3">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-sm font-medium">Результаты</h2>
                {totalHits !== undefined && (
                  <span className="text-muted-foreground text-xs">
                    Всего совпадений: {totalHits.toLocaleString("ru-RU")} · показано до{" "}
                    {items.length}
                  </span>
                )}
              </div>

              {items.length === 0 && !loading && (
                <p className="text-muted-foreground rounded-lg border border-dashed py-8 text-center text-sm">
                  Нет компаний в выборке для SIC {normalizedSic}. Попробуйте другой
                  код.
                </p>
              )}

              <ul className="flex flex-col gap-2">
                {items.map((item, index) => {
                  const num = item.company_number ?? "";
                  const href = num
                    ? `https://find-and-update.company-information.service.gov.uk/company/${num}`
                    : undefined;
                  const rowKey = num || `${item.company_name ?? "row"}-${index}`;
                  return (
                    <li key={rowKey}>
                      <Card size="sm" className="py-3">
                        <CardContent className="flex flex-col gap-2 px-3 pt-0 pb-0">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0">
                              {href ? (
                                <a
                                  href={href}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-foreground font-medium underline decoration-muted-foreground underline-offset-2 hover:decoration-foreground"
                                >
                                  {item.company_name ?? "—"}
                                </a>
                              ) : (
                                <span className="font-medium">{item.company_name ?? "—"}</span>
                              )}
                              <div className="text-muted-foreground mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs">
                                {num && <span>№ {num}</span>}
                                {item.company_status && (
                                  <span className="capitalize">{item.company_status}</span>
                                )}
                                {item.company_type && <span>{item.company_type}</span>}
                                {item.date_of_creation && (
                                  <span>Создана: {item.date_of_creation}</span>
                                )}
                              </div>
                            </div>
                            {item.sic_codes && item.sic_codes.length > 0 && (
                              <span className="bg-muted shrink-0 rounded-md px-2 py-0.5 font-mono text-[11px]">
                                {item.sic_codes.join(", ")}
                              </span>
                            )}
                          </div>
                          <p className="text-muted-foreground text-xs leading-relaxed">
                            {formatAddress(item)}
                          </p>
                        </CardContent>
                      </Card>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
