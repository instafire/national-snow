import { BrowserRouter, Route, Routes } from "react-router-dom";
import HomePage from "./pages/home";
import { lazy, Suspense } from "react";
import { MotionConfig } from "motion/react";
const InfoPage = lazy(() => import("./pages/info"));
const DesignKitDemo = lazy(() => import("./pages/_design"));
const DashboardPage = lazy(() => import("./pages/dashboard"));
const AdminPage = lazy(() => import("./pages/admin"));
const AuthPage = lazy(() => import("./pages/auth"));
const NotFound = lazy(() => import("./pages/not-found"));
import { ThemeProvider } from "@/components/theme-provider";

export default function App() {
  return (
    <ThemeProvider>
      <MotionConfig reducedMotion="user">
        <BrowserRouter>
          <Suspense
            fallback={
              <div className="grid min-h-screen place-items-center" role="status">
                Loading National Snow…
              </div>
            }
          >
            <Routes>
              <Route path="/_design" element={<DesignKitDemo />} />
              <Route path="/" element={<HomePage />} />
              <Route path="/privacy" element={<InfoPage />} />
              <Route path="/unsubscribe" element={<InfoPage unsubscribe />} />
              <Route path="/login" element={<AuthPage mode="login" />} />
              <Route path="/signup" element={<AuthPage mode="signup" />} />
              <Route path="/forgot-password" element={<AuthPage mode="forgot" />} />
              <Route path="/reset-password" element={<AuthPage mode="reset" />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/admin" element={<AdminPage />} />
              {/* Catch-all — without this an unmatched URL rendered a blank white page. */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </MotionConfig>
    </ThemeProvider>
  );
}
