import { BrowserRouter, Route, Routes } from "react-router-dom";
import HomePage from "./pages/home";
import DesignKitDemo from "./pages/_design";
import AuthPage from "./pages/auth";

import DashboardPage from "./pages/dashboard";
import AdminPage from "./pages/admin";
import { ThemeProvider } from "@/components/theme-provider";

export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/_design" element={<DesignKitDemo />} />
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<AuthPage mode="login" />} />
          <Route path="/signup" element={<AuthPage mode="signup" />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/admin" element={<AdminPage />} />
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  );
}
