import { Navigate, useLocation } from "react-router-dom";

export default function Login() {
  const location = useLocation();
  return <Navigate to={`/auth${location.search}`} replace />;
}
