/* eslint-disable react/no-unknown-property */
import { Canvas } from "@react-three/fiber";
import clsx from "clsx";
import { m, useAnimationControls } from "framer-motion";
import { Suspense, useEffect, useRef, useState } from "react";

import useTheme from "@/hooks/useTheme";

import AnimatedModel from "./AnimatedModel";
import CameraRig from "./CameraRig";
import HeaderImageAnimation from "./HeaderImageAnimation";
import MinecraftScene from "./MinecraftScene";
import { AnimationState } from "./modelAnimations";

function HeaderImage() {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const controlsHeaderImage = useAnimationControls();
  const controlsHeaderOutline = useAnimationControls();
  const [loaded] = useState(false);
  const [isButtonVisible, setIsButtonVisible] = useState(false);
  const [isHovering, setIsHovering] = useState(false);
  const [isMenuVisible, setIsMenuVisible] = useState(false);
  const [isPageVisible, setIsPageVisible] = useState(true);
  const hoverTimerRef = useRef(null);
  const animStateRef = useRef<AnimationState>({ clip: "idle", time: 0 });

  useEffect(() => {
    const handleVisibilityChange = () => {
      setIsPageVisible(!document.hidden);
    };

    handleVisibilityChange();
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  useEffect(() => {
    if (loaded) {
      controlsHeaderImage.start({
        opacity: 1,
        transition: { duration: 0.5 },
      });
    }
  }, [loaded, controlsHeaderImage]);

  useEffect(() => {
    if (isHovering) {
      hoverTimerRef.current = setTimeout(() => {
        setIsButtonVisible(true);
      }, 1500);
    } else if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
    }

    return () => {
      if (hoverTimerRef.current) {
        clearTimeout(hoverTimerRef.current);
      }
    };
  }, [isHovering]);

  const handleHover = () => {
    setIsHovering(true);
  };

  const handleHoverEnd = () => {
    setIsHovering(false);
  };

  const handleClick = () => {
    setIsMenuVisible(!isMenuVisible); // 切换菜单的显示状态
  };

  return (
    <div className={clsx("relative h-[590px] w-[603px]")}>
      <div
        className={clsx(
          "from-accent-400/20 via-accent-400/0 absolute top-0 right-0 h-[590px] w-[375px] rounded-full bg-gradient-to-t",
          "dark:from-accent-600/10 dark:via-accent-600/0",
        )}
      >
        <div className={clsx("absolute right-0 bottom-0 overflow-hidden")}>
          <m.div
            className={clsx("absolute z-[10]")}
            initial={{ opacity: 1 }}
            animate={controlsHeaderOutline}
          >
            <HeaderImageAnimation
              onAnimationComplete={() => {
                controlsHeaderOutline.start({
                  opacity: 0,
                  transition: {
                    duration: 0.2,
                    delay: 0.15,
                  },
                });
                controlsHeaderImage.start({
                  opacity: 1,
                  transition: {
                    duration: 0.15,
                  },
                });
              }}
            />
          </m.div>
          <m.div
            className={clsx("h-[500px] w-[500px]")}
            initial={{ opacity: 0 }}
            animate={controlsHeaderImage}
            style={{
              pointerEvents: "none",
              filter: isDark
                ? "saturate(1.16) contrast(1.08) drop-shadow(0 0 14px rgba(120, 160, 255, 0.22))"
                : "saturate(1.18) contrast(1.05) drop-shadow(0 0 12px rgba(255, 205, 140, 0.26))",
            }} // 禁用 Canvas 的鼠标事件，用 CSS 滤镜做调色与柔光
          >
            <Canvas
              shadows
              dpr={[1, 1.5]}
              frameloop={isPageVisible ? "always" : "never"}
              camera={{ position: [0.2, -0.25, 5.7], fov: 50 }}
            >
              <Suspense fallback={null}>
                <MinecraftScene isDark={isDark} />
                <AnimatedModel
                  animStateRef={animStateRef}
                  onHover={handleHover}
                  onHoverEnd={handleHoverEnd}
                />
                <CameraRig animStateRef={animStateRef} />
              </Suspense>
            </Canvas>
          </m.div>
        </div>
      </div>

      {isButtonVisible && (
        <m.button
          onClick={handleClick}
          className="absolute bottom-4 right-4 rounded-full bg-blue-500 p-3 text-white shadow-lg transition-colors duration-200 hover:bg-blue-600"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5 }} // 动画持续时间
          style={{ zIndex: 100, pointerEvents: "auto" }} // 确保按钮在最上层且可以接收点击事件
        >
          预留彩蛋位
        </m.button>
      )}

      {/* {isMenuVisible && (
        <m.div
          className="absolute bottom-4 left-[calc(100%+10px)] w-60 rounded-lg bg-white p-4 shadow-lg"
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 20 }}
          transition={{ duration: 0.3 }}
        >
          <h3 className="text-lg font-bold">这里没有彩蛋</h3>
          <ul>
            <li className="py-2">选项 1</li>
            <li className="py-2">选项 2</li>
            <li className="py-2">选项 3</li>
          </ul>
        </m.div>
      )} */}
    </div>
  );
}

export default HeaderImage;
