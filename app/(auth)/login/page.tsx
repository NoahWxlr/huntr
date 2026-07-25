"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { sendMagicLink, signIn, signUp, type AuthResult } from "./actions";

function Feedback({ state }: { state: AuthResult | undefined }) {
  if (!state) return null;
  if (state.error) return <p className="text-sm text-destructive">{state.error}</p>;
  if (state.message) return <p className="text-sm text-muted-foreground">{state.message}</p>;
  return null;
}

export default function LoginPage() {
  const [signInState, signInAction, signInPending] = useActionState(signIn, undefined);
  const [signUpState, signUpAction, signUpPending] = useActionState(signUp, undefined);
  const [magicState, magicAction, magicPending] = useActionState(sendMagicLink, undefined);
  const [mode, setMode] = useState<"password" | "magic">("password");

  return (
    <div className="flex min-h-svh items-center justify-center bg-muted/40 p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-2xl">huntr</CardTitle>
          <CardDescription>
            Automated job search, resume tailoring, and application prep.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {mode === "password" ? (
            <Tabs defaultValue="signin">
              <TabsList className="w-full">
                <TabsTrigger value="signin" className="flex-1">Sign in</TabsTrigger>
                <TabsTrigger value="signup" className="flex-1">Sign up</TabsTrigger>
              </TabsList>
              <TabsContent value="signin">
                <form action={signInAction} className="space-y-4 pt-2">
                  <div className="space-y-2">
                    <Label htmlFor="signin-email">Email</Label>
                    <Input id="signin-email" name="email" type="email" required autoComplete="email" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="signin-password">Password</Label>
                    <Input id="signin-password" name="password" type="password" required autoComplete="current-password" />
                  </div>
                  <Feedback state={signInState} />
                  <Button type="submit" className="w-full" disabled={signInPending}>
                    {signInPending ? "Signing in…" : "Sign in"}
                  </Button>
                </form>
              </TabsContent>
              <TabsContent value="signup">
                <form action={signUpAction} className="space-y-4 pt-2">
                  <div className="space-y-2">
                    <Label htmlFor="signup-email">Email</Label>
                    <Input id="signup-email" name="email" type="email" required autoComplete="email" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="signup-password">Password</Label>
                    <Input id="signup-password" name="password" type="password" required minLength={8} autoComplete="new-password" />
                  </div>
                  <Feedback state={signUpState} />
                  <Button type="submit" className="w-full" disabled={signUpPending}>
                    {signUpPending ? "Creating account…" : "Create account"}
                  </Button>
                </form>
              </TabsContent>
            </Tabs>
          ) : (
            <form action={magicAction} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="magic-email">Email</Label>
                <Input id="magic-email" name="email" type="email" required autoComplete="email" />
              </div>
              <Feedback state={magicState} />
              <Button type="submit" className="w-full" disabled={magicPending}>
                {magicPending ? "Sending…" : "Send magic link"}
              </Button>
            </form>
          )}
          <Button
            variant="link"
            className="mt-4 w-full"
            onClick={() => setMode(mode === "password" ? "magic" : "password")}
          >
            {mode === "password" ? "Use a magic link instead" : "Use email & password instead"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
