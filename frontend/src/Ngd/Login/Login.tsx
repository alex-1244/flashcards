import { FormEvent, useRef, useState } from "react";
import apiConfig from "../../apiConfig";
import axios from "axios";
import TokenCache from "../TokenCache";
import { crmErrorMessage } from "../apiError";
import { Navigate, useNavigate } from "react-router-dom";

export default function Login() {
  const username = useRef<HTMLInputElement>(null);
  const password = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  if (TokenCache.getToken() != null) return <Navigate to="/ngd/partners" replace />;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    setError("");
    try {
      const response = await axios.post(`${apiConfig.baseUrl}/keycrm/token`, {
        username: username.current?.value.trim(),
        password: password.current?.value,
      });
      TokenCache.setToken(response.data.token);
      navigate("/ngd/partners");
    } catch (error) {
      setError(crmErrorMessage(error));
    } finally { setLoading(false); }
  };

  return <section className="crm-login-panel">
    <p className="crm-eyebrow">Вхід до звітів</p>
    <h1>Вітаємо в помічнику CRM</h1>
    <p className="crm-lead">Увійдіть, щоб переглянути продажі та підготувати звіти для брендів.</p>
    <div className="crm-login-note">Використовуйте <strong>логін і пароль від KeyCRM</strong> — ті самі, з якими входите у вашу CRM.</div>
    <form className="crm-login-form" onSubmit={handleSubmit} aria-busy={loading}>
      <label htmlFor="crm-username">Логін або електронна пошта CRM</label>
      <input id="crm-username" name="username" autoComplete="username" type="text" ref={username}
        placeholder="Ваш логін у KeyCRM" autoCapitalize="none" spellCheck={false} required />
      <label htmlFor="crm-password">Пароль CRM</label>
      <input id="crm-password" name="password" autoComplete="current-password" type="password" ref={password}
        placeholder="Ваш пароль від KeyCRM" required />
      {error && <p className="crm-alert" role="alert">{error}</p>}
      <button className="crm-primary-button" type="submit" disabled={loading}>{loading ? "Входимо…" : "Увійти до CRM"}</button>
    </form>
  </section>;
}
