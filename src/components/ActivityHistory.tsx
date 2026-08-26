import { useMemo, useState } from "react";
import { formatNumber } from "../lib/lab";
import type { ChartPoint } from "../types";
import { AreaLineChart, BarChart } from "./Charts";

type ActivityHistoryProps = {
  byMonth: Record<string, number>;
  byDay: Record<string, number>;
  byHour: Record<string, number>;
};

const monthNames = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const monthShortNames = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

function monthKey(year: number, monthIndex: number) {
  return `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
}

function findPeakIndex(values: number[]) {
  return values.reduce((peak, value, index) => value > values[peak] ? index : peak, 0);
}

export function sumClicksInYear(byMonth: Record<string, number>, year: number) {
  return Object.entries(byMonth).reduce((total, [key, value]) => key.startsWith(`${year}-`) ? total + value : total, 0);
}

export function ActivityHistory({ byMonth, byDay, byHour }: ActivityHistoryProps) {
  const currentDate = new Date();
  const currentYear = currentDate.getFullYear();
  const currentMonth = currentDate.getMonth();
  const availableYears = useMemo(() => {
    const years = new Set<number>([currentYear]);
    Object.keys(byMonth).forEach((key) => {
      const year = Number(key.slice(0, 4));
      if (Number.isInteger(year)) years.add(year);
    });
    return [...years].sort((left, right) => right - left);
  }, [byMonth, currentYear]);
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const monthlyValues = monthNames.map((_, index) => byMonth[monthKey(selectedYear, index)] ?? 0);
  const yearTotal = monthlyValues.reduce((total, value) => total + value, 0);
  const peakMonthIndex = findPeakIndex(monthlyValues);
  const peakValue = monthlyValues[peakMonthIndex];
  const activeMonths = monthlyValues.filter((value) => value > 0).length;
  const monthlyAverage = activeMonths ? yearTotal / activeMonths : 0;
  const selectedMonthPrefix = monthKey(selectedYear, selectedMonth);
  const dayCount = new Date(selectedYear, selectedMonth + 1, 0).getDate();
  const dailyValues = Array.from({ length: dayCount }, (_, index) => byDay[`${selectedMonthPrefix}-${String(index + 1).padStart(2, "0")}`] ?? 0);
  const peakDayIndex = findPeakIndex(dailyValues);
  const hourlyValues = Array.from({ length: 24 }, (_, hour) => Object.entries(byHour).reduce((total, [key, value]) => key.startsWith(`${selectedMonthPrefix}-`) && key.endsWith(`-${String(hour).padStart(2, "0")}`) ? total + value : total, 0));
  const peakHourIndex = findPeakIndex(hourlyValues);
  const monthlyPoints: ChartPoint[] = monthlyValues.map((value, index) => ({ key: monthKey(selectedYear, index), label: monthShortNames[index], value, detail: monthNames[index] }));
  const dailyPoints: ChartPoint[] = dailyValues.map((value, index) => ({ key: `${selectedMonthPrefix}-${index + 1}`, label: String(index + 1).padStart(2, "0"), value, detail: `${index + 1} de ${monthNames[selectedMonth]}` }));
  const hourlyPoints: ChartPoint[] = hourlyValues.map((value, hour) => ({ key: String(hour), label: `${String(hour).padStart(2, "0")}h`, value }));

  function selectYear(year: number) {
    const values = monthNames.map((_, index) => byMonth[monthKey(year, index)] ?? 0);
    setSelectedYear(year);
    setSelectedMonth(year === currentYear ? currentMonth : findPeakIndex(values));
  }

  return <section className="activity-history" aria-labelledby="activity-history-title" data-reveal="game">
    <div className="history-heading">
      <div><p className="eyebrow">Arquivo coletivo</p><h3 id="activity-history-title">Um ano contado mês a mês.</h3><p>Cada mês permanece no arquivo depois de encerrado. Na virada do ano, os doze meses formam o retrato completo daquela edição.</p></div>
      <div className="year-selector" aria-label="Selecionar ano">{availableYears.map((year) => <button type="button" className={year === selectedYear ? "active" : ""} key={year} onClick={() => selectYear(year)}>{year}</button>)}</div>
    </div>

    <div className="history-summary">
      <article data-glow><span>{selectedYear === currentYear ? "Ano em andamento" : "Ano encerrado"}</span><strong>{formatNumber(yearTotal)}</strong><small>cliques registrados em {selectedYear}</small></article>
      <article data-glow><span>Mês recordista</span><strong>{peakValue ? monthNames[peakMonthIndex] : "—"}</strong><small>{peakValue ? `${formatNumber(peakValue)} cliques` : "O primeiro registro ainda não chegou"}</small></article>
      <article data-glow><span>Média mensal ativa</span><strong>{activeMonths ? formatNumber(monthlyAverage) : "—"}</strong><small>{activeMonths} {activeMonths === 1 ? "mês com atividade" : "meses com atividade"}</small></article>
    </div>

    <article className="monthly-chart-card" data-glow>
      <div className="chart-title-row"><div><p className="eyebrow">Visão anual</p><h4>Os doze meses de {selectedYear}</h4></div><span>Selecione um ponto para abrir os detalhes</span></div>
      <AreaLineChart points={monthlyPoints} ariaLabel={`Cliques por mês em ${selectedYear}`} selectedKey={monthKey(selectedYear, selectedMonth)} onSelect={(_, index) => setSelectedMonth(index)} />
    </article>

    <div className="history-details">
      <article className="daily-chart-card" data-glow>
        <div className="chart-title-row"><div><p className="eyebrow">Detalhe diário</p><h4>{monthNames[selectedMonth]} de {selectedYear}</h4></div><span>{dailyValues[peakDayIndex] ? `Dia ${peakDayIndex + 1}: ${formatNumber(dailyValues[peakDayIndex])}` : "Sem registros"}</span></div>
        <AreaLineChart points={dailyPoints} ariaLabel={`Atividade diária em ${monthNames[selectedMonth]}`} />
      </article>
      <article className="hourly-heatmap-card" data-glow>
        <div className="chart-title-row"><div><p className="eyebrow">Ritmo do mês</p><h4>Atividade por horário</h4></div><span>{hourlyValues[peakHourIndex] ? `Pico às ${String(peakHourIndex).padStart(2, "0")}h` : "Sem registros"}</span></div>
        <BarChart points={hourlyPoints} ariaLabel={`Atividade por horário em ${monthNames[selectedMonth]}`} />
      </article>
    </div>
  </section>;
}
