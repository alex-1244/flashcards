import React, { useState } from "react";
import apiConfig from "../../apiConfig";
import axios from "axios";
import TokenCache from "../TokenCache";
import { crmErrorMessage } from "../apiError";
import { Navigate, useNavigate } from "react-router-dom";

const Login: React.FC<any> = () => {

  let username: React.RefObject<HTMLInputElement> = React.createRef();
  let password: React.RefObject<HTMLInputElement> = React.createRef();
  const navigate = useNavigate();

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (TokenCache.getToken() != null) return <Navigate to="/ngd/partners" />;

  const handleClick = async () => {
    setLoading(true);
    setError("");
    try {
    const usrName = username.current;
    const pass = password.current;

    const resp = await axios.post(`${apiConfig.baseUrl}/keycrm/token`, {
      username: usrName?.value,
      password: pass?.value,
    });

    TokenCache.setToken(resp.data.token);

    navigate(`/ngd/partners`);
    } catch (error) {
      setError(crmErrorMessage(error));
    } finally { setLoading(false); }
  };

  return (
    <div className="flashcard">
      <input aria-label="Логін CRM" autoComplete="username" type="text" ref={username} />
      <input aria-label="Пароль CRM" autoComplete="current-password" type="password" ref={password} />
      <br />
      <button onClick={handleClick} disabled={loading}>Login</button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
};

export default Login;
