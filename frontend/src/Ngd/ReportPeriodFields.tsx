import { getReportPeriods } from "./reportPeriod";

interface Props {
  from: string;
  to: string;
  onChange: (from: string, to: string) => void;
}

export default function ReportPeriodFields({ from, to, onChange }: Props) {
  const periods = getReportPeriods();
  return <fieldset className="crm-period">
    <legend>Період звіту</legend>
    <div className="crm-period-controls">
      <label>Від<input type="date" value={from} max={to || undefined} aria-label="Початок періоду"
        onChange={event => onChange(event.target.value, to)} /></label>
      <span className="crm-date-separator" aria-hidden="true">—</span>
      <label>До, включно<input type="date" value={to} min={from || undefined} aria-label="Кінець періоду"
        onChange={event => onChange(from, event.target.value)} /></label>
      <div className="crm-period-presets">
        <button type="button" className="crm-secondary-button" onClick={() => onChange(periods.current.from, periods.current.to)}>Цей місяць</button>
        <button type="button" className="crm-secondary-button" onClick={() => onChange(periods.previous.from, periods.previous.to)}>Минулий місяць</button>
      </div>
    </div>
    <p className="crm-hint">Кінцева дата враховується повністю, за київським часом.</p>
  </fieldset>;
}
