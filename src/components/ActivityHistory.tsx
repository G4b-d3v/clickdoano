import { useMemo, useState } from "react";
import { formatCompactNumber, formatNumber } from "../lib/lab";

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
  const monthMaximum = Math.max(1, ...monthlyValues);
  const selectedMonthPrefix = monthKey(selectedYear, selectedMonth);
  const dayCount = new Date(selectedYear, selectedMonth + 1, 0).getDate();
  const dailyValues = Array.from({ length: dayCount }, (_, index) => byDay[`${selectedMonthPrefix}-${String(index + 1).padStart(2, "0")}`] ?? 0);
  const dayMaximum = Math.max(1, ...dailyValues);
  const peakDayIndex = findPeakIndex(dailyValues);
  const hourlyValues = Array.from({ length: 24 }, (_, hour) => Object.entries(byHour).reduce((total, [key, value]) => key.startsWith(`${selectedMonthPrefix}-`) && key.endsWith(`-${String(hour).padStart(2, "0")}`) ? total + value : total, 0));
  const hourMaximum = Math.max(1, ...hourlyValues);
  const peakHourIndex = findPeakIndex(hourlyValues);

  function selectYear(year: number) {
    const values = monthNames.map((_, index) => byMonth[monthKey(year, index)] ?? 0);
    setSelectedYear(year);
    setSelectedMonth(year === currentYear ? currentMonth : findPeakIndex(values));
  }

  return <section className="activity-history" aria-labelledby="activity-history-title">
    <div className="history-heading">
      <div><p className="eyebrow">Arquivo coletivo</p><h3 id="activity-history-title">Um ano contado mês a mês.</h3><p>Cada mês permanece no arquivo depois de encerrado. Na virada do ano, os doze meses formam o retrato completo daquela edição.</p></div>
      <div className="year-selector" aria-label="Selecionar ano">{availableYears.map((year) => <button type="button" className={year === selectedYear ? "active" : ""} key={year} onClick={() => selectYear(year)}>{year}</button>)}</div>
    </div>

    <div className="history-summary">
      <article><span>{selectedYear === currentYear ? "Ano em andamento" : "Ano encerrado"}</span><strong>{formatNumber(yearTotal)}</strong><small>cliques registrados em {selectedYear}</small></article>
      <article><span>Mês recordista</span><strong>{peakValue ? monthNames[peakMonthIndex] : "—"}</strong><small>{peakValue ? `${formatNumber(peakValue)} cliques` : "O primeiro registro ainda não chegou"}</small></article>
      <article><span>Média mensal ativa</span><strong>{activeMonths ? formatNumber(monthlyAverage) : "—"}</strong><small>{activeMonths} {activeMonths === 1 ? "mês com atividade" : "meses com atividade"}</small></article>
    </div>

    <article className="monthly-chart-card">
      <div className="chart-title-row"><div><p className="eyebrow">Visão anual</p><h4>Os doze meses de {selectedYear}</h4></div><span>Clique em um mês para abrir os detalhes</span></div>
      <div className="monthly-bars" aria-label={`Cliques por mês em ${selectedYear}`}>{monthlyValues.map((value, index) => {
        const height = value ? Math.max(8, value / monthMaximum * 100) : 3;
        const selected = index === selectedMonth;
        const record = value > 0 && index === peakMonthIndex;
        return <button type="button" className={`${selected ? "selected " : ""}${record ? "record" : ""}`} key={monthNames[index]} onClick={() => setSelectedMonth(index)} aria-label={`${monthNames[index]} de ${selectedYear}: ${formatNumber(value)} cliques`}>
          <span className="month-total">{value ? formatCompactNumber(value) : "0"}</span><span className="month-bar"><i style={{ height: `${height}%` }} /></span><b>{monthShortNames[index]}</b>{record && <em>recorde</em>}
        </button>;
      })}</div>
    </article>

    <div className="history-details">
      <article className="daily-chart-card">
        <div className="chart-title-row"><div><p className="eyebrow">Detalhe diário</p><h4>{monthNames[selectedMonth]} de {selectedYear}</h4></div><span>{dailyValues[peakDayIndex] ? `Dia ${peakDayIndex + 1}: ${formatNumber(dailyValues[peakDayIndex])}` : "Sem registros"}</span></div>
        <div className="daily-bars" aria-label={`Atividade diária em ${monthNames[selectedMonth]}`}>{dailyValues.map((value, index) => <span key={index} title={`Dia ${index + 1}: ${formatNumber(value)} cliques`}><i style={{ height: `${value ? Math.max(7, value / dayMaximum * 100) : 2}%` }} /><small>{index % 5 === 0 || index === dailyValues.length - 1 ? index + 1 : ""}</small></span>)}</div>
      </article>
      <article className="hourly-heatmap-card">
        <div className="chart-title-row"><div><p className="eyebrow">Ritmo do mês</p><h4>Atividade por horário</h4></div><span>{hourlyValues[peakHourIndex] ? `Pico às ${String(peakHourIndex).padStart(2, "0")}h` : "Sem registros"}</span></div>
        <div className="hourly-heatmap" aria-label={`Atividade por horário em ${monthNames[selectedMonth]}`}>{hourlyValues.map((value, hour) => <span key={hour} title={`${String(hour).padStart(2, "0")}h: ${formatNumber(value)} cliques`} style={{ opacity: value ? .24 + value / hourMaximum * .76 : .1 }}><b>{String(hour).padStart(2, "0")}</b><small>{value ? formatCompactNumber(value) : "—"}</small></span>)}</div>
      </article>
    </div>
  </section>;
}
