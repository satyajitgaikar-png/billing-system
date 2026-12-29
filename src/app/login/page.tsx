"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import gsap from "gsap";
import {
  Lock,
  Mail,
  ArrowRight,
  Loader2,
  Eye,
  EyeOff,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { BasundiLogo } from "@/components/ui/logo";

type AccentKey = "orange" | "auto" | "cyan" | "violet" | "magenta" | "lime";

const ACCENTS: Record<Exclude<AccentKey, "auto">, { primary: string; secondary: string; glow: string; label: string }> = {
  orange: { primary: "#FF7900", secondary: "#FF9A2E", glow: "rgba(255, 121, 0, 0.35)", label: "Orange" },
  cyan: { primary: "#06B6D4", secondary: "#67E8F9", glow: "rgba(6, 182, 212, 0.35)", label: "Cyan" },
  violet: { primary: "#8B5CF6", secondary: "#C4B5FD", glow: "rgba(139, 92, 246, 0.35)", label: "Violet" },
  magenta: { primary: "#EC4899", secondary: "#F9A8D4", glow: "rgba(236, 72, 153, 0.35)", label: "Magenta" },
  lime: { primary: "#84CC16", secondary: "#BEF264", glow: "rgba(132, 204, 22, 0.35)", label: "Lime" },
};

const AUTO_KEYS: Exclude<AccentKey, "auto">[] = ["orange", "cyan", "violet", "magenta", "lime"];

export default function LoginPage() {
  const router = useRouter();
  const [lampOn, setLampOn] = useState(false);
  const [accentKey, setAccentKey] = useState<AccentKey>("orange");
  const [autoIdx, setAutoIdx] = useState(0);

  const [email, setEmail] = useState("admin@basunditeacafe.in");
  const [password, setPassword] = useState("admin123");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unverifiedEmail, setUnverifiedEmail] = useState(false);
  const [loading, setLoading] = useState(false);
  const [granted, setGranted] = useState(false);

  const cardRef = useRef<HTMLDivElement>(null);
  const spotlightRef = useRef<HTMLDivElement>(null);
  const lampGroupRef = useRef<HTMLDivElement>(null);
  const bulbRef = useRef<HTMLDivElement>(null);
  const coneRef = useRef<HTMLDivElement>(null);
  const wirePathRef = useRef<SVGPathElement>(null);
  const pulseRef = useRef<SVGCircleElement>(null);

  const activeColor =
    accentKey === "auto" ? ACCENTS[AUTO_KEYS[autoIdx]] : ACCENTS[accentKey];

  // Auto color cycle when in Auto mode
  useEffect(() => {
    if (accentKey !== "auto") return;
    const id = setInterval(() => {
      setAutoIdx((i) => (i + 1) % AUTO_KEYS.length);
    }, 2800);
    return () => clearInterval(id);
  }, [accentKey]);

  // Toggle Lamp & GSAP Wire Physics
  const toggleLamp = () => {
    const next = !lampOn;
    setLampOn(next);

    if (next) {
      const tl = gsap.timeline();
      tl.to(lampGroupRef.current, { y: 14, duration: 0.14, ease: "power2.out" })
        .to(
          wirePathRef.current,
          { attr: { d: "M 180 155 Q 105 220 12 250" }, duration: 0.14, ease: "power2.out" },
          "<"
        )
        .to(lampGroupRef.current, { y: 0, duration: 0.45, ease: "elastic.out(1, 0.45)" })
        .to(
          wirePathRef.current,
          { attr: { d: "M 180 140 Q 110 250 12 250" }, duration: 0.45, ease: "elastic.out(1, 0.45)" },
          "<"
        )
        // Bulb flicker
        .to(bulbRef.current, { opacity: 0.25, duration: 0.05 })
        .to(bulbRef.current, { opacity: 1, duration: 0.06 })
        .to(bulbRef.current, { opacity: 0.4, duration: 0.05 })
        .to(bulbRef.current, { opacity: 1, duration: 0.12 })
        // Light pulse along wire
        .fromTo(
          pulseRef.current,
          { attr: { cx: 180, cy: 140 }, opacity: 1 },
          { attr: { cx: 12, cy: 250 }, opacity: 0, duration: 0.45, ease: "power2.inOut" },
          "-=0.15"
        )
        .to(coneRef.current, { opacity: 1, scaleY: 1, duration: 0.35, ease: "power2.out" }, "-=0.35");
    } else {
      gsap.to(coneRef.current, { opacity: 0, scaleY: 0.85, duration: 0.3, ease: "power2.in" });
      gsap.to(bulbRef.current, { opacity: 0.25, duration: 0.25 });
    }
  };

  // 3D Card Tilt & Cursor Spotlight
  const handleCardMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const card = cardRef.current;
    if (!card || !lampOn) return;
    const rect = card.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const rotateY = ((x / rect.width) - 0.5) * 7;
    const rotateX = ((y / rect.height) - 0.5) * -7;

    gsap.to(card, {
      rotateX,
      rotateY,
      transformPerspective: 900,
      duration: 0.3,
      ease: "power2.out",
    });

    if (spotlightRef.current) {
      spotlightRef.current.style.background = `radial-gradient(280px circle at ${x}px ${y}px, ${activeColor.glow}, transparent 75%)`;
    }
  };

  const handleCardMouseLeave = () => {
    if (!cardRef.current) return;
    gsap.to(cardRef.current, { rotateX: 0, rotateY: 0, duration: 0.45, ease: "power2.out" });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lampOn) {
      toggleLamp();
      return;
    }
    setError(null);
    setUnverifiedEmail(false);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, rememberMe }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error || "Invalid email or password";
        if (msg.toLowerCase().includes("verify")) {
          setUnverifiedEmail(true);
          setError("Please verify your email address before logging in.");
        } else {
          setError(msg);
        }
        setLoading(false);
        return;
      }
      setGranted(true);
      setTimeout(() => {
        router.replace("/dashboard");
      }, 950);
    } catch {
      setError("Network error. Please try again.");
      setLoading(false);
    }
  };

  const quickFill = (roleEmail: string, rolePass: string) => {
    if (!lampOn) toggleLamp();
    setEmail(roleEmail);
    setPassword(rolePass);
    setError(null);
    setUnverifiedEmail(false);
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#080808] p-4 sm:p-8">
      {/* Main Split Stage */}
      <div className="relative z-10 flex w-full max-w-5xl flex-col-reverse items-center justify-center gap-8 lg:flex-row lg:gap-4">
        {/* LEFT: Glassmorphism Sign-In Card */}
        <div
          ref={cardRef}
          onMouseMove={handleCardMouseMove}
          onMouseLeave={handleCardMouseLeave}
          style={{
            borderColor: lampOn ? `${activeColor.primary}66` : "rgba(255,255,255,0.08)",
            boxShadow: lampOn
              ? `0 0 55px ${activeColor.glow}, inset 0 1px 0 rgba(255,255,255,0.1)`
              : "0 20px 50px rgba(0,0,0,0.8)",
            opacity: lampOn ? 1 : 0.42,
            filter: lampOn ? "none" : "grayscale(45%)",
          }}
          className="relative w-full max-w-[430px] overflow-hidden rounded-[22px] border bg-[#0E0E0E]/90 p-7 backdrop-blur-2xl transition-all duration-500 sm:p-8"
        >
          {/* Cursor Spotlight Layer */}
          <div
            ref={spotlightRef}
            className="pointer-events-none absolute inset-0 transition-opacity duration-300"
            style={{ opacity: lampOn ? 1 : 0 }}
          />

          <div className="relative z-10">
            <div className="mb-5 flex items-center justify-between">
              <BasundiLogo />
              <span
                className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider"
                style={{
                  borderColor: lampOn ? `${activeColor.primary}55` : "rgba(255,255,255,0.1)",
                  color: lampOn ? activeColor.secondary : "#71717A",
                  backgroundColor: lampOn ? `${activeColor.primary}18` : "rgba(255,255,255,0.03)",
                }}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: lampOn ? "#22C55E" : "#71717A" }}
                />
                {lampOn ? "ONLINE" : "OFFLINE"}
              </span>
            </div>

            {granted ? (
              <div className="py-10 text-center">
                <div
                  className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-500/40 bg-emerald-500/15 text-emerald-400 shadow-[0_0_30px_rgba(34,197,94,0.35)]"
                >
                  <CheckCircle2 className="h-9 w-9 animate-bounce" />
                </div>
                <h2 className="text-xl font-bold text-white">Access Granted</h2>
                <p className="mt-1 text-sm text-zinc-400">
                  Entering BASUNDI TEA CAFE POS...
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setGranted(false);
                    setLoading(false);
                  }}
                  className="mt-5 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs text-zinc-300"
                >
                  Back
                </button>
              </div>
            ) : (
              <>
                <div className="mb-5">
                  <h1 className="text-xl font-bold tracking-tight text-white">
                    Welcome back
                  </h1>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    {lampOn
                      ? "Sign in to BASUNDI TEA CAFE POS & Management"
                      : "Click the hanging lamp to power on the terminal"}
                  </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-3.5">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-zinc-300">
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                      <input
                        type="email"
                        required
                        suppressHydrationWarning
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@basunditeacafe.in"
                        className="input-glass h-11 w-full pl-10 pr-4 text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="text-xs font-medium text-zinc-300">Password</label>
                      <Link
                        href="/forgot-password"
                        className="text-xs font-medium hover:underline"
                        style={{ color: activeColor.secondary }}
                      >
                        Forgot password?
                      </Link>
                    </div>
                    <div className="relative">
                      <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                      <input
                        type={showPassword ? "text" : "password"}
                        required
                        suppressHydrationWarning
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="input-glass h-11 w-full pl-10 pr-14 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center gap-1 text-[11px] font-medium text-zinc-400 hover:text-white"
                      >
                        {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        <span>{showPassword ? "Hide" : "Show"}</span>
                      </button>
                    </div>
                  </div>

                  <label className="flex items-center gap-2 text-xs text-zinc-400">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      style={{ accentColor: activeColor.primary }}
                    />
                    Keep me signed in
                  </label>

                  {error && (
                    <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs font-medium text-red-300">
                      <p>{error}</p>
                      {unverifiedEmail && (
                        <Link
                          href={`/verify-email?email=${encodeURIComponent(email)}`}
                          className="mt-1 inline-block font-semibold underline"
                          style={{ color: activeColor.secondary }}
                        >
                          Resend verification OTP →
                        </Link>
                      )}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    style={{
                      background: `linear-gradient(135deg, ${activeColor.primary}, ${activeColor.secondary})`,
                      boxShadow: lampOn ? `0 0 24px ${activeColor.glow}` : "none",
                    }}
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-bold text-[#080808] transition hover:brightness-110 disabled:opacity-50"
                  >
                    {loading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <>
                        {lampOn ? "Sign in" : "Power On & Sign in"}{" "}
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>
                </form>

                <div className="mt-5 border-t border-white/10 pt-4">
                  <div className="mb-2 flex items-center justify-between text-[11px] text-zinc-400">
                    <span className="flex items-center gap-1 font-medium uppercase tracking-wider">
                      <ShieldCheck className="h-3.5 w-3.5" style={{ color: activeColor.secondary }} />
                      Demo Accounts
                    </span>
                    <Link
                      href="/register"
                      className="font-semibold hover:underline"
                      style={{ color: activeColor.secondary }}
                    >
                      Create an account
                    </Link>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => quickFill("admin@basunditeacafe.in", "admin123")}
                      className="rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-white/25 hover:text-white"
                    >
                      Admin
                    </button>
                    <button
                      type="button"
                      onClick={() => quickFill("manager@basunditeacafe.in", "manager123")}
                      className="rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-white/25 hover:text-white"
                    >
                      Manager
                    </button>
                    <button
                      type="button"
                      onClick={() => quickFill("cashier@basunditeacafe.in", "cashier123")}
                      className="rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-white/25 hover:text-white"
                    >
                      Cashier
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* RIGHT: Hanging Pendant Lamp + Curved Power Wire */}
        <div className="relative flex h-[280px] w-[260px] shrink-0 flex-col items-center justify-start lg:h-[420px] lg:w-[290px]">
          {/* Curved Power Cable connecting Lamp to Login Card */}
          <svg
            className="pointer-events-none absolute -left-24 top-0 hidden h-full w-[320px] lg:block"
            viewBox="0 0 320 420"
            fill="none"
          >
            <path
              ref={wirePathRef}
              d="M 180 140 Q 110 250 12 250"
              stroke={lampOn ? activeColor.primary : "#27272A"}
              strokeWidth="2.5"
              strokeLinecap="round"
              style={{
                filter: lampOn ? `drop-shadow(0 0 8px ${activeColor.primary})` : "none",
                transition: "stroke 0.35s ease",
              }}
            />
            <circle
              ref={pulseRef}
              cx="180"
              cy="140"
              r="5"
              fill={activeColor.secondary}
              opacity="0"
            />
          </svg>

          {/* Hanging Cord from Ceiling */}
          <div className="h-14 w-[2px] bg-zinc-700 lg:h-20" />

          {/* Interactive Lamp Shade & Bulb */}
          <div
            ref={lampGroupRef}
            onClick={toggleLamp}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === "Enter" && toggleLamp()}
            aria-label="Toggle pendant lamp"
            className="group relative flex cursor-pointer flex-col items-center select-none"
          >
            {/* Lamp Shade */}
            <div
              className="relative z-10 h-16 w-28 rounded-t-full border border-white/15 bg-gradient-to-b from-zinc-800 to-zinc-950 shadow-xl transition-transform group-hover:scale-105"
              style={{
                borderBottomColor: lampOn ? activeColor.primary : "rgba(255,255,255,0.1)",
              }}
            >
              <div className="mx-auto mt-2 h-1.5 w-8 rounded-full bg-white/10" />
            </div>

            {/* Glowing Bulb */}
            <div
              ref={bulbRef}
              className="-mt-2 h-7 w-10 rounded-b-full transition-all duration-300"
              style={{
                backgroundColor: lampOn ? activeColor.secondary : "#3F3F46",
                opacity: lampOn ? 1 : 0.3,
                boxShadow: lampOn
                  ? `0 0 32px 10px ${activeColor.glow}`
                  : "none",
              }}
            />

            {/* Volumetric Light Cone + Floating Dust Particles */}
            <div
              ref={coneRef}
              className="pointer-events-none relative -mt-1 h-48 w-64 origin-top opacity-0"
              style={{
                clipPath: "polygon(36% 0%, 64% 0%, 100% 100%, 0% 100%)",
                background: `linear-gradient(to bottom, ${activeColor.glow}, transparent 90%)`,
              }}
            >
              <Sparkles
                className="mx-auto mt-10 h-5 w-5 animate-pulse opacity-60"
                style={{ color: activeColor.secondary }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Bottom-Right Controls: Status Pill & Color Pills */}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-2 lg:fixed lg:bottom-5 lg:right-6 lg:mt-0">
        <button
          type="button"
          onClick={toggleLamp}
          className="rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-xs font-medium text-zinc-300 backdrop-blur-md transition hover:border-white/25"
        >
          {lampOn
            ? "Lamp on. Click it again to switch off"
            : "Click the lamp to power the panel"}
        </button>

        <div className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] p-1 backdrop-blur-md">
          {(["orange", "auto", "cyan", "violet", "magenta", "lime"] as AccentKey[]).map(
            (key) => (
              <button
                key={key}
                type="button"
                onClick={() => setAccentKey(key)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize transition ${
                  accentKey === key
                    ? "bg-white/15 text-white"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                {key}
              </button>
            )
          )}
        </div>
      </div>
    </div>
  );
}
