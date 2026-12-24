"use client";

import Link from "next/link";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { useState } from "react";
import { BrandLogo } from "@/components/brand/logo";
import { Button } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

export function PublicHeader({ transparent = false }: { transparent?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <header
      className={cn(
        "sticky top-0 z-40 border-b border-line/70 backdrop-blur-xl",
        transparent ? "bg-paper/78" : "bg-paper/92"
      )}
    >
      <div className="mx-auto flex h-[72px] max-w-[1240px] items-center justify-between px-5 sm:px-7 lg:px-8">
        <BrandLogo />
        <nav className="hidden items-center gap-7 text-sm font-medium text-muted md:flex" aria-label="主导航">
          <Link href="/#flow" className="transition hover:text-ink">工作流</Link>
          <Link href="/#capabilities" className="transition hover:text-ink">核心能力</Link>
          <Link href="/#experience" className="transition hover:text-ink">体验路线</Link>
          <Link href="/about" className="transition hover:text-ink">关于作品</Link>
        </nav>
        <div className="hidden items-center md:flex">
          <Link href="/workspace">
            <Button size="sm" className="group">
              进入工作台
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Button>
          </Link>
        </div>
        <button
          type="button"
          className="grid h-10 w-10 place-items-center rounded-xl border border-line bg-surface text-ink md:hidden"
          aria-expanded={open}
          aria-label="打开导航菜单"
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>
      {open ? (
        <div className="border-t border-line/70 bg-surface px-5 py-4 md:hidden">
          <div className="flex flex-col gap-1 text-sm font-medium text-muted">
            <Link href="/#flow" className="rounded-xl px-3 py-2.5 hover:bg-canvas" onClick={() => setOpen(false)}>工作流</Link>
            <Link href="/#capabilities" className="rounded-xl px-3 py-2.5 hover:bg-canvas" onClick={() => setOpen(false)}>核心能力</Link>
            <Link href="/#experience" className="rounded-xl px-3 py-2.5 hover:bg-canvas" onClick={() => setOpen(false)}>体验路线</Link>
            <Link href="/about" className="rounded-xl px-3 py-2.5 hover:bg-canvas" onClick={() => setOpen(false)}>关于作品</Link>
          </div>
          <div className="mt-3">
            <Link href="/workspace" onClick={() => setOpen(false)}><Button className="w-full">进入工作台</Button></Link>
          </div>
        </div>
      ) : null}
    </header>
  );
}
