import { useEffect, useState } from "react";
import { Navigate, useLocation, Outlet } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import {
  forceLogout,
  refreshAccessToken,
  getMyProfile,
} from "../../store/slices/authSlice";
import { disconnectSocket } from "../../services/socket.service";
import LoadingState from "../common/LoadingState";

export default function ProtectedRoute({ allowedRoles }) {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshFailed, setRefreshFailed] = useState(false);
  const [profileAttempted, setProfileAttempted] = useState(false);

  const location = useLocation();
  const dispatch = useDispatch();

  const { user, token, activeRole, isLoading } = useSelector(
    (state) => state.auth
  );

  const storedAccessToken =
    typeof window !== "undefined" ? localStorage.getItem("accessToken") : null;
  const storedRefreshToken =
    typeof window !== "undefined" ? localStorage.getItem("refreshToken") : null;

  const activeAccessToken = token || storedAccessToken;

  // 1. Handle silent token refresh
  useEffect(() => {
    if (
      !activeAccessToken &&
      storedRefreshToken &&
      !isRefreshing &&
      !refreshFailed
    ) {
      setIsRefreshing(true);
      dispatch(refreshAccessToken())
        .unwrap()
        .then(() => dispatch(getMyProfile()).unwrap())
        .then(() => {
          setProfileAttempted(true);
        })
        .catch(() => {
          setRefreshFailed(true);
        })
        .finally(() => {
          setIsRefreshing(false);
        });
    }
  }, [
    activeAccessToken,
    storedRefreshToken,
    isRefreshing,
    refreshFailed,
    dispatch,
  ]);

  // 2. Fetch profile if access token exists on page reload, but user object is missing
  useEffect(() => {
    if (
      activeAccessToken &&
      !user &&
      !isLoading &&
      !isRefreshing &&
      !profileAttempted
    ) {
      setProfileAttempted(true);
      dispatch(getMyProfile());
    }
  }, [
    activeAccessToken,
    user,
    isLoading,
    isRefreshing,
    profileAttempted,
    dispatch,
  ]);

  // 3. Handle clean logout side effects safely inside useEffect
  const shouldLogout =
    !storedRefreshToken ||
    refreshFailed ||
    (activeAccessToken && profileAttempted && !isLoading && !user);

  useEffect(() => {
    if (shouldLogout && (token || user || storedAccessToken)) {
      dispatch(forceLogout());
      disconnectSocket();
    }
  }, [shouldLogout, token, user, storedAccessToken, dispatch]);

  // --- RENDER GUARDS ---

  if (shouldLogout) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (isRefreshing || !user) {
    return <LoadingState message="Loading..." />;
  }

  // 4. Role-based access check (must match active role, not all historical roles)
  const currentRole =
    activeRole ||
    (typeof user.role === "string"
      ? user.role
      : Array.isArray(user.role)
      ? user.role[0]
      : "student");

  const hasAccess = allowedRoles.includes(currentRole);

  if (!hasAccess) {
    const dashboardMap = {
      admin: "/admin/dashboard",
      teacher: "/teacher/dashboard",
      student: "/student/dashboard",
    };
    return (
      <Navigate to={dashboardMap[currentRole] || "/student/dashboard"} replace />
    );
  }

  return (
    <div className="w-[95%] my-4 mx-8">
      <Outlet />
    </div>
  );
}
