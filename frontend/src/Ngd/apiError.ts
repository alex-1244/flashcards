import axios from "axios";
import TokenCache from "./TokenCache";

export function crmErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error) && error.response?.status === 401) {
    TokenCache.clearToken();
    return "Сесія CRM закінчилась. Увійдіть знову.";
  }
  if (axios.isAxiosError(error) && error.response?.status === 403) {
    return "Немає доступу до цього звіту в CRM.";
  }
  return "Не вдалося завантажити дані CRM. Спробуйте ще раз.";
}
