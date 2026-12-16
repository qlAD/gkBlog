import clsx from "clsx";
import {
  JetBrains_Mono as JetBrainsMono,
  Noto_Sans_SC as NotoSansSC,
  Plus_Jakarta_Sans as PlusJakartaSans,
} from "next/font/google";
import { PropsWithChildren, useEffect } from "react";

const jetbrainsMono = JetBrainsMono({
  subsets: ["latin"],
  variable: "--font-mono",
});

const plusJakartaSans = PlusJakartaSans({
  subsets: ["latin"],
  variable: "--font-sans",
});

// 中文正文使用思源黑体（Noto Sans SC）。
// CJK 字体会按 unicode-range 拆成上百个分片，关闭 preload 避免在 <head> 中
// 注入大量预加载链接，由浏览器按页面实际用字按需加载对应分片。
const notoSansSC = NotoSansSC({
  variable: "--font-cjk",
  display: "swap",
  preload: false,
});

function Root({ children }: PropsWithChildren) {
  useEffect(() => {
    document.documentElement.classList.add(
      jetbrainsMono.variable,
      plusJakartaSans.variable,
      notoSansSC.variable,
    );
  }, []);

  return (
    <div
      id="__root"
      className={clsx([
        jetbrainsMono.variable,
        plusJakartaSans.variable,
        notoSansSC.variable,
      ])}
    >
      {children}
    </div>
  );
}

export default Root;
