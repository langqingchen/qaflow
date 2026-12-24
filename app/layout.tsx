import type { Metadata, Viewport } from "next";
import "@/app/globals.css";
import { WorkspaceProvider } from "@/components/providers/workspace-provider";
import { PRODUCT } from "@/lib/config";

export const metadata: Metadata = {
  title: {
    default: `${PRODUCT.name}｜${PRODUCT.headline}`,
    template: `%s｜${PRODUCT.name}`
  },
  description: PRODUCT.subheadline,
  applicationName: PRODUCT.name,
  keywords: ["软件测试", "测试管理", "QAFlow", "全流程测试", "质量保障", "作品集"],
  authors: [{ name: PRODUCT.authorPlaceholder }],
  openGraph: {
    title: `${PRODUCT.name}｜${PRODUCT.headline}`,
    description: PRODUCT.subheadline,
    type: "website",
    locale: "zh_CN"
  }
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f4f2ed"
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>
        <WorkspaceProvider>{children}</WorkspaceProvider>
      </body>
    </html>
  );
}
