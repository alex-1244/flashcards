import { useEffect } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import TokenCache from "./TokenCache";
import "./Crm.css";

export default function CrmLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const isLogin = location.pathname === "/ngd/login";
  useEffect(() => {
    const previousLang = document.documentElement.lang;
    const previousTitle = document.title;
    document.body.classList.add("crm-page");
    document.documentElement.lang = "uk";
    document.title = "CRM помічник — звіти за брендами";
    return () => {
      document.body.classList.remove("crm-page");
      document.documentElement.lang = previousLang;
      document.title = previousTitle;
    };
  }, []);
  return <div className="crm-shell">
    <header className="crm-header">
      <Link className="crm-wordmark" to={isLogin ? "/ngd/login" : "/ngd/partners"}>
        <span className="crm-brand-mark" aria-hidden="true">ЇЇ</span>
        <span>CRM помічник<small>Звіти за брендами</small></span>
      </Link>
      {!isLogin && <button className="crm-text-button" onClick={() => {
        TokenCache.clearToken();
        navigate("/ngd/login");
      }}>Вийти з CRM</button>}
    </header>
    <main className={isLogin ? "crm-main crm-main-login" : "crm-main"}><Outlet /></main>
  </div>;
}
