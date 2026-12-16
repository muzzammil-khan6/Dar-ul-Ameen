import { useEffect } from "react";
import LoadingState from "../../common/LoadingState";

export default function Google() {
  useEffect(() => {
    window.location.href = `/api/auth/google`;
  }, []);

  return (
    <div className="min-h-[70vh] flex items-center justify-center">
      <LoadingState message="Connecting to Google..." />
    </div>
  );
}v
