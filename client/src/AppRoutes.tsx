import { useEffect, useRef } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { BuildFooter } from "./components/BuildFooter.js";
import { Checking } from "./components/Checking.js";
import { ScreenErrorBoundary } from "./components/ErrorPage.js";
import { RequireAuth } from "./components/RequireAuth.js";
import { RequireRole } from "./components/RequireRole.js";
import { homeFor, useAuth } from "./context/AuthContext.js";
import { Decided } from "./screens/Decided.js";
import { Login } from "./screens/Login.js";
import { MyRequests } from "./screens/MyRequests.js";
import { NewRequest } from "./screens/NewRequest.js";
import { NotAvailable } from "./screens/NotAvailable.js";
import { RequestDetail } from "./screens/RequestDetail.js";
import { ReviewInbox } from "./screens/ReviewInbox.js";
import { Summary } from "./screens/Summary.js";

// The routes (SDS §4.1). Guards are a convenience for people: the API refuses the same calls on its own.

function Home() {
  const { status, user } = useAuth();
  if (status === "checking") return <Checking />;
  return <Navigate to={status === "signedIn" && user ? homeFor(user.role) : "/login"} replace />;
}

// F-10 part F (contract §2.1, AC-F10-10): when another user is now signed in (in another tab), go to that user's
// start page. Together with the key on <Routes>, which builds every screen again, nothing loaded for the earlier user
// stays on the page.
function useStartPageOnUserChange() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const lastUserId = useRef<number | null>(null);
  useEffect(() => {
    if (!user) return;
    if (lastUserId.current !== null && lastUserId.current !== user.id) navigate(homeFor(user.role), { replace: true });
    lastUserId.current = user.id;
  }, [user, navigate]);
}

export function AppRoutes() {
  const { user } = useAuth();
  useStartPageOnUserChange();
  return (
    <>
      <ScreenErrorBoundary>
        <Routes key={user ? `user-${user.id}` : "signed-out"}>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<Home />} />
          <Route element={<RequireAuth />}>
            <Route path="/requests" element={<MyRequests />} />
            <Route path="/requests/new" element={<NewRequest />} />
            <Route path="/requests/:id" element={<RequestDetail />} />
            <Route path="/summary" element={<Summary />} />
            <Route element={<RequireRole role="REVIEWER" />}>
              <Route path="/reviews" element={<ReviewInbox />} />
              <Route path="/reviews/decided" element={<Decided />} />
            </Route>
            <Route path="*" element={<NotAvailable />} />
          </Route>
        </Routes>
      </ScreenErrorBoundary>
      <BuildFooter />
    </>
  );
}
