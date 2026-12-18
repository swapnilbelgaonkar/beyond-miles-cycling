"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Mountain, ArrowRight, Users, Route, ShieldCheck, Lock } from "lucide-react";
import { useStore } from "@/lib/data/store";
import { ROLE_LABEL } from "@/lib/domain/rbac";
import { Avatar, Badge, Field, Input, Button, Skeleton } from "@/components/ui";

const SLIDES = [
  { icon: Users, title: "Ride Together", text: "Live team coordination, group chat and check-ins for all six riders." },
  { icon: Route, title: "Every Kilometre Counts", text: "Route versions, daily segments, milestones and progress you can trust." },
  { icon: ShieldCheck, title: "Stay Safe. Stay Connected.", text: "Wellness reminders, offline-first records and a clear SOS workflow." },
];

export default function LoginPage() {
  const users = useStore((s) => s.users);
  const riders = useStore((s) => s.riders);
  const login = useStore((s) => s.login);
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [slide, setSlide] = useState(0);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    const t = setInterval(() => setSlide((s) => (s + 1) % SLIDES.length), 4500);
    return () => clearInterval(t);
  }, []);

  const signIn = (id: string) => {
    login(id);
    const u = users.find((x) => x.id === id);
    router.replace(u?.role === "family" ? "/family" : "/");
  };

  const S = SLIDES[slide];
  return (
    <div className="grid min-h-screen bg-canvas lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden overflow-hidden bg-[linear-gradient(135deg,#6843FF,#4931D4)] p-14 text-white lg:flex lg:flex-col">
        <div className="flex items-center gap-3">
          <div className="grid h-14 w-14 place-items-center rounded-[17px] bg-white/15 backdrop-blur">
            <Mountain size={28} aria-hidden />
          </div>
          <div>
            <div className="text-[20px] font-bold">Beyond Miles</div>
            <div className="text-[13px] text-white/70">Expedition Operating System</div>
          </div>
        </div>
        <div className="mt-auto">
          <div className="text-[13px] font-semibold uppercase tracking-[2px] text-white/60">Pune to Bhutan Cycling Expedition</div>
          <h1 className="mt-3 text-[52px] font-bold leading-[1.05] tracking-[-1.6px]">
            Six Cyclists.
            <br />
            Two Nations.
            <br />
            One Journey.
          </h1>
          <div key={slide} className="page-in mt-10 flex max-w-md gap-4 rounded-[24px] bg-white/10 p-5 backdrop-blur">
            <S.icon size={26} className="shrink-0" aria-hidden />
            <div>
              <div className="text-[17px] font-semibold">{S.title}</div>
              <p className="mt-1 text-[14px] text-white/75">{S.text}</p>
            </div>
          </div>
          <div className="mt-4 flex gap-2" role="tablist" aria-label="Onboarding">
            {SLIDES.map((_, i) => (
              <button key={i} onClick={() => setSlide(i)} aria-label={`Slide ${i + 1}`} className={`h-1.5 rounded-full transition-all ${i === slide ? "w-8 bg-white" : "w-3 bg-white/40"}`} />
            ))}
          </div>
        </div>
        <svg viewBox="0 0 600 200" className="pointer-events-none absolute -right-10 bottom-0 w-[110%] opacity-25" aria-hidden>
          <path d="M0 200 L90 90 L150 140 L240 40 L330 150 L400 80 L480 130 L600 30 L600 200 Z" fill="white" />
        </svg>
      </div>

      <div className="flex items-center justify-center p-6 md:p-12">
        <div className="w-full max-w-[520px]">
          <h2 className="text-[34px] font-bold tracking-[-1px]">Sign in</h2>
          <p className="mt-1 text-[15px] text-muted">Every Mile. A Memory.</p>

          <div className="mt-8 space-y-4 opacity-60">
            <Field label="Email" hint="Production sign-in uses individual accounts with email verification (Firebase Authentication). Not connected in this demonstration build.">
              <Input type="email" placeholder="you@example.com" disabled />
            </Field>
            <Field label="Password">
              <Input type="password" placeholder="••••••••" disabled />
            </Field>
            <Button size="lg" className="w-full" icon={Lock} disabled>
              Sign in
            </Button>
          </div>

          <div className="mt-10 flex items-center gap-3">
            <span className="h-px flex-1 bg-line" />
            <span className="text-[12px] font-semibold uppercase tracking-[1px] text-faint">Explore with a demo account</span>
            <span className="h-px flex-1 bg-line" />
          </div>
          <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
            {!mounted
              ? Array.from({ length: 9 }).map((_, i) => <Skeleton key={i} className="h-[68px]" />)
              : users.map((u) => {
                  const r = riders.find((x) => x.id === u.riderId);
                  return (
                    <button
                      key={u.id}
                      onClick={() => signIn(u.id)}
                      className="group flex items-center gap-3 rounded-[18px] bg-white p-3 text-left shadow-[var(--shadow-card)] transition hover:-translate-y-[2px] hover:shadow-[var(--shadow-lift)]"
                    >
                      <Avatar initials={r?.initials ?? u.name.split(" ").map((p) => p[0]).join("")} color={r?.color ?? (u.role === "family" ? "#F16A91" : u.role === "support" ? "#1FA971" : "#171729")} size={42} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-semibold">{u.name}</span>
                        <span className="block text-[12px] text-muted">{ROLE_LABEL[u.role]}</span>
                      </span>
                      <ArrowRight size={16} className="text-faint transition group-hover:translate-x-0.5 group-hover:text-brand" aria-hidden />
                    </button>
                  );
                })}
          </div>
          <div className="mt-6">
            <Badge tone="warn">All names, locations and records are fictional demonstration data.</Badge>
          </div>
        </div>
      </div>
    </div>
  );
}
