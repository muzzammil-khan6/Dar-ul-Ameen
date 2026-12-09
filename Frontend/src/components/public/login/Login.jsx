import { useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  resetAuthState,
  forceLogout,
  refreshAccessToken,
  getMyProfile,
} from "../../../store/slices/authSlice";

import LogoAndTitle from "./logoAndTitle/LogoAndTitle";
import Form from "./form/Form";

export default function Login() {

  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  const { user, activeRole } = useSelector(
    (state) => state.auth,
  );

  useEffect(() => {
    dispatch(resetAuthState());
  }, [dispatch]);

  // If user possesses a valid refresh token, regenerate access token and navigate to dashboard
  useEffect(() => {
    if (!user) return;

    const from = location.state?.from?.pathname || null;
    if (from) {
      navigate(from, { replace: true });
      return;
    }

    if (activeRole === "admin") navigate("/admin/dashboard", { replace: true });
    else if (activeRole === "teacher") {
      if (user.teachingStatus === "pending") navigate("/teacher/pending-approval", { replace: true });
      else navigate("/teacher/dashboard", { replace: true });
    } else navigate("/student/dashboard", { replace: true });
  
  }, [user, activeRole, navigate, location, dispatch]);



  return (
    <div className="min-h-[85vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 bg-ivory">
      <div className="max-w-md w-full space-y-6">
        <LogoAndTitle/>
        <Form/>
      </div>
    </div>
  );
}
