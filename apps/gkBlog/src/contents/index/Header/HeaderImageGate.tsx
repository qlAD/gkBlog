import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const HeaderImage = dynamic(() => import("./HeaderImage"), {
  ssr: false,
  loading: () => (
    <div
      className="from-accent-400/20 dark:from-accent-600/10 h-[590px] w-[603px] rounded-full bg-gradient-to-t to-transparent"
      aria-hidden
    />
  ),
});

function HeaderImageGate() {
  const [shouldRender, setShouldRender] = useState(false);

  useEffect(() => {
    const desktopQuery = window.matchMedia("(min-width: 1024px)");
    const reducedMotionQuery = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );

    const update = () => {
      setShouldRender(desktopQuery.matches && !reducedMotionQuery.matches);
    };

    update();
    desktopQuery.addEventListener("change", update);
    reducedMotionQuery.addEventListener("change", update);

    return () => {
      desktopQuery.removeEventListener("change", update);
      reducedMotionQuery.removeEventListener("change", update);
    };
  }, []);

  return shouldRender ? <HeaderImage /> : null;
}

export default HeaderImageGate;
