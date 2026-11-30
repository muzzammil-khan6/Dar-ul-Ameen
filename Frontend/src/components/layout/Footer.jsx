import { memo } from "react";
import BottomLegalBar from "./footer/BottomLegalBar";
import MainColumns from "./footer/MainColumns";



function Footer() {

  return (
    <footer className="bg-primary text-white select-none py-8 lg:pt-12 w-screen px-4">
      <MainColumns/>
      <BottomLegalBar/>
    </footer>
  );
}

export default memo(Footer);
