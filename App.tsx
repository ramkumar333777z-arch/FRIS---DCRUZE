import { Route, Routes } from "react-router-dom";

import { RequireAuth } from "@/auth/RequireAuth";
import { AuthLayout } from "@/layouts/AuthLayout";
import { DashboardLayout } from "@/layouts/DashboardLayout";
import { PublicLayout } from "@/layouts/PublicLayout";
import { CvePage } from "@/pages/CvePage";
import { DashboardPage } from "@/pages/DashboardPage";
import { DiscoveryPage } from "@/pages/DiscoveryPage";
import { FirmwarePage } from "@/pages/FirmwarePage";
import { LandingPage } from "@/pages/LandingPage";
import { LoginPage } from "@/pages/LoginPage";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { PlatformStatusPage } from "@/pages/PlatformStatusPage";
import { RecommendationsPage } from "@/pages/RecommendationsPage";
import { RegisterPage } from "@/pages/RegisterPage";
import { RiskPage } from "@/pages/RiskPage";

/**
 * Public site → authentication → protected dashboard.
 *
 * Everything under /dashboard passes through RequireAuth, which re-validates the
 * stored session against GET /auth/me before rendering.
 */
export default function App() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={<LandingPage />} />
      </Route>

      <Route element={<AuthLayout />}>
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
      </Route>

      <Route element={<RequireAuth />}>
        <Route path="dashboard" element={<DashboardLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="discovery" element={<DiscoveryPage />} />
          <Route path="firmware" element={<FirmwarePage />} />
          <Route path="cve" element={<CvePage />} />
          <Route path="risk" element={<RiskPage />} />
          <Route path="recommendations" element={<RecommendationsPage />} />
          <Route path="platform" element={<PlatformStatusPage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
