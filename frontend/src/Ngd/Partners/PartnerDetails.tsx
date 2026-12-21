import React, { useEffect, useState } from "react";
import apiConfig from "../../apiConfig";
import axios from "axios";
import TokenCache from "../TokenCache";
import { crmErrorMessage } from "../apiError";
import { Link, useParams, useSearchParams } from "react-router-dom";
import ReportPeriodFields from "../ReportPeriodFields";
import { getReportPeriods } from "../reportPeriod";
import { toBackendFormat } from "../../helpers/dateFormat";

const PartnerDetails: React.FC<any> = () => {
  const { id } = useParams();
  const [ getParams, setParams ] = useSearchParams();
  const defaultPeriod = getReportPeriods().default;
  const [sales, setSales] = useState<any[]>([]);
  const [partnerName, setPartnerName] = useState<string>("");
  const [total, setTotal] = useState<any>({
    buy: 0,
    sale: 0,
    income: 0,
    amount: 0,
  });
  const [buttonDisabled, setButtonDisabled] = useState<boolean>(false);
  const [dateFrom, setDateFrom] = useState<string>(getParams.get("dateFrom") ?? defaultPeriod.from);
  const [dateTo, setDateTo] = useState<string>(getParams.get("dateTo") ?? defaultPeriod.to);
  const [partnerEmail, setPartnerEmail] = useState<string>(
    TokenCache.getEmail(+id!) ?? ""
  );

  let email: React.RefObject<HTMLInputElement> = React.createRef();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    setSales([]);
    const load = async () => {
      try {
        if (!dateFrom || !dateTo || dateFrom > dateTo) {
          setError("Оберіть коректний період.");
          return;
        }
        const data = await fetchSales(dateFrom, dateTo, controller.signal);
        if (!controller.signal.aborted) {
          setSales(data.products);
          setPartnerName(data.partnerName);
          setTotal(calculateToals(data.products));
        }
      } catch (error) {
        if (!controller.signal.aborted) setError(crmErrorMessage(error));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    load();
    return () => controller.abort();
  }, [id, dateFrom, dateTo, reload]);

  function calculateToals(products: any[]) {
    let total_buy = 0;
    let total_sale = 0;
    let total_income = 0;
    let total_amount = 0;

    products.map((p) => {
      total_buy += p.total_purchase;
      total_sale += p.total_price;
      total_income += p.total_margin_amount;
      total_amount += p.salesCount;
    });

    return {
      buy: total_buy,
      sale: total_sale,
      income: total_income,
      amount: total_amount,
    };
  }

  async function fetchSales(dateFrom: string, dateTo: string, signal: AbortSignal): Promise<any> {
    var partners = await axios.get(
      `${apiConfig.baseUrl}/keycrm/products?category=${id}&startDate=${toBackendFormat(dateFrom)}&endDate=${toBackendFormat(dateTo)}`,
      {
        signal,
        headers: {
          Authentication: TokenCache.getToken(),
        },
      }
    );

    const data = await partners.data;
    return data;
  }

  const sendEmail = async () => {
    setButtonDisabled(true);
    setTimeout(() => {
      setButtonDisabled(false);
    }, 10000);

    TokenCache.setEmail(+id!, email.current!.value);

    const resp = await axios.post(
      `${apiConfig.baseUrl}/keycrm/report`,
      {
        Category: id,
        Email: email.current!.value,
        StartDate: toBackendFormat(dateFrom),
        EndDate: toBackendFormat(dateTo)
      },
      {
        headers: {
          Authentication: TokenCache.getToken(),
        },
      }
    );
  };

  const downloadReport = async () => {
    const resp = await axios({
      url:`${apiConfig.baseUrl}/keycrm/report-file?category=${id}&startDate=${toBackendFormat(dateFrom)}&endDate=${toBackendFormat(dateTo)}`,
      responseType: 'blob',
      headers:{
        Authentication: TokenCache.getToken()
      },
    }).then((response) => {
      // create file link in browser's memory
      const href = URL.createObjectURL(response.data);

      // create "a" HTML element with href to file & click
      const link = document.createElement('a');
      link.href = href;
      link.setAttribute('download', `${partnerName}.csv`); //or any other extension
      document.body.appendChild(link);
      link.click();

      // clean up "a" element & remove ObjectURL
      document.body.removeChild(link);
      URL.revokeObjectURL(href);
    });;
  };

  const changePeriod = (from: string, to: string) => {
    setDateFrom(from);
    setDateTo(to);
    const next = new URLSearchParams(getParams);
    next.set("dateFrom", from);
    next.set("dateTo", to);
    setParams(next, { replace: true });
  };
  const backParams = new URLSearchParams({ dateFrom, dateTo });
  if (getParams.get("q")) backParams.set("q", getParams.get("q")!);

  return (
    <section className="crm-report">
      <Link className="crm-back-link" to={`/ngd/partners?${backParams}`}>← До списку брендів</Link>
      <p className="crm-eyebrow">Звіт про продажі</p>
      <h1>{partnerName || "Звіт за брендом"}</h1>
      <ReportPeriodFields from={dateFrom} to={dateTo} onChange={changePeriod} />
      {loading && <p className="crm-state" role="status">Завантаження звіту…</p>}
      {error && <div className="crm-alert" role="alert">
        <p>{error}</p>
        <button onClick={() => setReload(value => value + 1)}>Спробувати ще раз</button>
        <a href="/ngd/login">Увійти в CRM</a>
      </div>}
      {!loading && !error && <div>
        {sales.length === 0 && <p>За вибраний період продажів немає.</p>}
        <div className="crm-table-scroll"><table className="sales-table">
          <thead>
            <tr>
              <th>Назва товару</th>
              <th>Середня ціна</th>
              <th>Сума закупівлі</th>
              <th>Сума продажів</th>
              <th>Прибуток</th>
              <th>Кількість товарів</th>
            </tr>
          </thead>
          <tbody>
            {sales.map((sale) => (
              <tr key={sale.id}>
                <td>{sale.title}</td>
                <td>{sale.avg_price}</td>

                <td>{sale.total_purchase}</td>
                <td>{sale.total_price}</td>
                <td>{sale.total_margin_amount}</td>
                <td>{sale.salesCount}</td>
              </tr>
            ))}
            <tr key="total" className="total-row">
              <td>Разом</td>
              <td>-</td>
              <td>{total.buy}</td>
              <td>{total.sale}</td>
              <td>{total.income}</td>
              <td>{total.amount}</td>
            </tr>
          </tbody>
        </table></div>
        <div className="send-report-block">
          <label htmlFor="report-email">Електронна пошта бренду<input
            id="report-email"
            type="email"
            placeholder="brand@example.com"
            ref={email}
            value={partnerEmail}
            onChange={(e) => setPartnerEmail(e.target.value)}
          /></label>
          <br />
          <button onClick={sendEmail} disabled={buttonDisabled}>
            Надіслати звіт
          </button>
          <button onClick={downloadReport}>
            Завантажити CSV
          </button>
        </div>
      </div>}
    </section>
  );
};

export default PartnerDetails;
