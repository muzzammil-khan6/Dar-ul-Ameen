import { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import Card from "../../common/Card";
import {
  registerUser,
  resetAuthState,
} from "../../../store/slices/authSlice";
import LogoAndTitle from "./afterGoogleLogin/topSection/LogoAndTitle";
import GoogleLoginScreen from "./beforeGoogleLogin/GoogleLoginScreen";
import VerifiedBanner from "./afterGoogleLogin/bottomForm/top/VerifiedBanner";
import RoleSelector from "./afterGoogleLogin/bottomForm/bottom/RoleSelector";
import Form from "./afterGoogleLogin/bottomForm/bottom/Form";

export default function Register() {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  const [refCode, setRefCode] = useState("");
  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    phone: "",
    city: "",
    country: "",
    preferredLanguage: "English",
    role: "student",
    password: "",
  });

  const { isSuccess, user, tempGoogleAuth } =
    useSelector((state) => state.auth);

  // Extract Google Auth information from location state, Redux, or sessionStorage
  const locationState = location.state || {};
  const googleAuth =
    locationState.tempToken && locationState.email
      ? locationState
      : tempGoogleAuth?.tempToken && tempGoogleAuth?.email
        ? tempGoogleAuth
        : null;

  useEffect(() => {
    const refFromUrl = new URLSearchParams(location.search).get("ref");
    if (refFromUrl) {
      try { sessionStorage.setItem("dar_ul_ameen_ref", refFromUrl); } catch {}
      setRefCode(refFromUrl);
    } else {
      setRefCode(sessionStorage.getItem("dar_ul_ameen_ref") || "");
    }
  }, [location.search]);


  // Sync Google profile data into formData when Google auth is detected
  useEffect(() => {
    if (googleAuth) {
      setFormData((prev) => ({
        ...prev,
        fullName: prev.fullName || googleAuth.name || "",
        email: googleAuth.email || "",
      }));
    }
  }, [googleAuth]);

  useEffect(() => {
    dispatch(resetAuthState());
  }, [dispatch]);

  // Navigate after successful registration
  useEffect(() => {
    if (isSuccess && user) {
      if (formData.role === "teacher") {
        navigate("/teacher/pending-approval");
      } else {
        navigate("/student/dashboard");
      }
    }
  }, [isSuccess, user, formData.role, navigate]);


  const handleSubmit = (e) => {
    e.preventDefault();
    if (!googleAuth?.tempToken) {
      return;
    }
    const payload = {
      ...formData,
      email: googleAuth.email, // Ensure email strictly matches Google verified email
      tempToken: googleAuth.tempToken,
      ref: refCode || undefined,
    };
    dispatch(registerUser(payload));
  };




  // =========================================================================
  // STEP 1: Google Login Screen (Registration form does NOT appear without it)
  // =========================================================================
  if (!googleAuth) {
    return (
      <GoogleLoginScreen refCode={refCode} />
    );
  }

  // =========================================================================
  // STEP 2: Registration Form (Shown ONLY after Google authentication)
  // =========================================================================
  return (
    <div className="min-h-[85vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 bg-ivory">
      <div className="max-w-xl w-full space-y-6">
        <LogoAndTitle refCode={refCode} />

        <Card className="p-8 bg-white border border-border rounded-xl shadow-xs">
          {/* Verified Google Account Banner */}
          <VerifiedBanner googleAuth={ googleAuth } />

          {/* Registration Form with exact required fields */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Role Selection */}
            <RoleSelector formData={ formData }  setFormData={ setFormData } />
            <Form googleAuth={googleAuth} formData={ formData } setFormData={ setFormData }/>
          </form>

          <div className="mt-6 text-center text-xs text-muted">
            {t("auth.alreadyHaveAccount")}{" "}
            <Link
              to="/login"
              className="font-semibold text-primary hover:text-primaryDark transition-colors"
            >
              {t("auth.loginButton")}
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
