"use client";

import { useState } from "react";
import { Link } from "@/components/Link";
import { useNavigate } from "@/hooks/useNavigate";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { AuthShell } from "@/components/AuthShell";
import { PinField } from "@/components/PinField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function Login() {
  const { signIn, signInWithPin } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pin, setPin] = useState("");
  const [pinInvalid, setPinInvalid] = useState(false);
  const [loading, setLoading] = useState(false);

  const from = useSearchParams()?.get("from") ?? "/account";

  // A staff email signs in here too, but a staff session has no customer
  // orders — send them to the console instead of an empty account page.
  const destination = (session?: "customer" | "staff") =>
    session === "staff" && from === "/account" ? "/admin" : from;

  const submitPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error, session } = await signIn(email, password);
    setLoading(false);
    if (error) {
      toast.error(error);
      return;
    }
    toast.success("Welcome back!");
    navigate(destination(session), { replace: true });
  };

  const submitPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      toast.error("Enter your email.");
      return;
    }
    if (pin.length !== 4 && pin.length !== 6) {
      toast.error("Enter your 4 or 6-digit PIN.");
      return;
    }
    setLoading(true);
    const { error, session } = await signInWithPin(email.trim(), pin);
    setLoading(false);
    if (error) {
      toast.error(error);
      setPinInvalid(true);
      setPin("");
      window.setTimeout(() => setPinInvalid(false), 600);
      return;
    }
    toast.success("Welcome back!");
    navigate(destination(session), { replace: true });
  };

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to manage your orders, addresses and wishlist."
      footer={
        <>
          New to JadeXpress?{" "}
          <Link to="/account/register" className="font-medium text-primary hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <Tabs defaultValue="password" className="w-full">
        <TabsList className="mb-5 grid w-full grid-cols-2 bg-secondary">
          <TabsTrigger value="password">Password</TabsTrigger>
          <TabsTrigger value="pin">PIN</TabsTrigger>
        </TabsList>

        <TabsContent value="password">
          <form onSubmit={submitPassword} className="space-y-4">
            <div>
              <Label className="mb-1.5 block text-sm font-medium">Email</Label>
              <Input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <Label className="text-sm font-medium">Password</Label>
                <Link
                  to="/account/forgot-password"
                  className="text-xs text-primary hover:underline"
                >
                  Forgot?
                </Link>
              </div>
              <Input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>
            <Button type="submit" className="w-full shadow-gold" disabled={loading}>
              {loading ? "Signing in…" : "Sign in"}
            </Button>
          </form>
        </TabsContent>

        <TabsContent value="pin">
          <form onSubmit={submitPin} className="space-y-4">
            <div>
              <Label className="mb-1.5 block text-sm font-medium">Email</Label>
              <Input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>
            <div>
              <Label htmlFor="login-pin" className="mb-2 block text-sm font-medium">
                PIN
              </Label>
              <PinField
                id="login-pin"
                value={pin}
                onChange={(v) => {
                  setPin(v);
                  if (pinInvalid) setPinInvalid(false);
                }}
                invalid={pinInvalid}
                aria-describedby="login-pin-hint"
              />
              <p id="login-pin-hint" className="mt-2 text-xs text-muted-foreground">
                Starts with 4 boxes. If your PIN has 6 digits, keep typing — the
                boxes expand automatically.
              </p>
            </div>
            <Button
              type="submit"
              className="w-full shadow-gold"
              disabled={loading || (pin.length !== 4 && pin.length !== 6)}
            >
              {loading ? "Signing in…" : "Sign in with PIN"}
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              Customers create a PIN from Account → Profile. Staff PINs are set in
              the JadeXpress POS app.
            </p>
          </form>
        </TabsContent>
      </Tabs>
    </AuthShell>
  );
}
