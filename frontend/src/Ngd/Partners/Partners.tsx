import { useEffect, useState } from "react";
import apiConfig from "../../apiConfig";
import TokenCache from "../TokenCache";
import { crmErrorMessage } from "../apiError";
import { Link, useSearchParams } from "react-router-dom";
import axios from "axios";
import ReportPeriodFields from "../ReportPeriodFields";
import { getReportPeriods } from "../reportPeriod";

interface Partner { id: number; name: string }

export default function Partners() {
  const [params, setParams] = useSearchParams();
  const defaults = getReportPeriods().default;
  const dateFrom = params.get("dateFrom") ?? defaults.from;
  const dateTo = params.get("dateTo") ?? defaults.to;
  const search = params.get("q") ?? "";
  const [partners, setPartners] = useState<Partner[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const validPeriod = !!dateFrom && !!dateTo && dateFrom <= dateTo;

  useEffect(() => {
    const controller = new AbortController();
    setError("");
    setLoading(true);
    axios.get(`${apiConfig.baseUrl}/keycrm/partners`, {
      signal: controller.signal,
      headers: { Authentication: TokenCache.getToken() },
    }).then(response => setPartners(response.data.partners))
      .catch(error => { if (!controller.signal.aborted) setError(crmErrorMessage(error)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [reload]);

  function updateFilters(from: string, to: string, query = search) {
    const next = new URLSearchParams(params);
    next.set("dateFrom", from);
    next.set("dateTo", to);
    if (query) next.set("q", query); else next.delete("q");
    setParams(next, { replace: true });
  }
  const normalized = search.normalize("NFKC").trim().toLocaleLowerCase("uk-UA");
  const visible = partners.filter(partner => partner.name.normalize("NFKC").toLocaleLowerCase("uk-UA").includes(normalized));
  const reportParams = new URLSearchParams({ dateFrom, dateTo });
  if (search) reportParams.set("q", search);

  return <>
    <div className="crm-page-heading">
      <h1>Бренди</h1>
    </div>
    <div className="crm-filter-panel">
      <ReportPeriodFields from={dateFrom} to={dateTo} onChange={(from, to) => updateFilters(from, to)} />
      <label className="crm-search" htmlFor="brand-search">Пошук бренду
        <input id="brand-search" type="search" value={search} placeholder="Введіть назву бренду…"
          onChange={event => updateFilters(dateFrom, dateTo, event.target.value)} />
      </label>
    </div>
    {!validPeriod && <p className="crm-alert" role="alert">Оберіть початок і кінець періоду. Початок не може бути пізніше кінця.</p>}
    {loading && <p className="crm-state" role="status">Завантажуємо бренди…</p>}
    {error && <div className="crm-alert" role="alert"><p>{error}</p>
      <div className="crm-actions"><button onClick={() => setReload(value => value + 1)}>Спробувати ще раз</button><Link to="/ngd/login">Увійти в CRM</Link></div>
    </div>}
    {!loading && !error && <>
      <div className="crm-results-summary" role="status">{search ? "Знайдено брендів" : "Усього брендів"}: <strong>{visible.length}</strong></div>
      {visible.length ? <div className="crm-brand-grid">
        {visible.map(partner => <Link className="crm-brand-card" key={partner.id}
          aria-disabled={!validPeriod} tabIndex={validPeriod ? undefined : -1}
          onClick={event => { if (!validPeriod) event.preventDefault(); }}
          to={`/ngd/partners/${partner.id}?${reportParams}`}>
          <span className="crm-brand-name">{partner.name}</span>
          <span className="crm-brand-action">Переглянути звіт <span aria-hidden="true">↗</span></span>
        </Link>)}
      </div> : <div className="crm-empty-state"><h2>{search ? "Брендів не знайдено" : "Поки немає брендів"}</h2>
        <p>{search ? "Спробуйте іншу назву або очистіть пошук." : "Бренди з вашої CRM з’являться тут."}</p>
        {search && <button className="crm-secondary-button" onClick={() => updateFilters(dateFrom, dateTo, "")}>Очистити пошук</button>}
      </div>}
    </>}
  </>;
}
