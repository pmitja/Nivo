"use client";

import { useActionState } from "react";
import { Check, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { unsubscribeAction } from "./actions";

export function UnsubscribeForm() {
  const [state, action, pending] = useActionState(unsubscribeAction, null);

  if (state?.ok) {
    return (
      <div className="rounded-[18px] border border-[#D9F4E5] bg-[#F2FFF7] p-6 text-center">
        <Check className="mx-auto h-7 w-7 text-[#167E53]" />
        <div className="mt-2 text-xl font-extrabold text-[#167E53]">Odjava zabeležena</div>
        <p className="mt-2 text-sm font-semibold leading-6 text-[#41745B]">{state.message}</p>
      </div>
    );
  }

  return (
    <form action={action} className="grid gap-5">
      <div className="grid gap-2">
        <Label htmlFor="unsubscribe-phone">Telefonska številka</Label>
        <Input
          id="unsubscribe-phone"
          name="phone"
          type="tel"
          autoComplete="tel"
          required
          placeholder="041 123 456"
        />
        <p className="text-xs font-semibold leading-5 text-[#8A8694]">
          Vnesite številko, na katero prejemate sporočila. Za tujo številko dodajte klicno kodo, npr. +1 352 555 0134.
        </p>
      </div>

      {state && !state.ok ? (
        <p role="status" className="rounded-[14px] bg-[#FFF5F5] px-4 py-3 text-sm font-bold text-[#9B2C2C]">
          {state.message}
        </p>
      ) : null}

      <Button disabled={pending} className="h-12">
        {pending ? "Odjavljam..." : "Odjavi me"}
        {pending ? null : <Send className="h-4 w-4" />}
      </Button>
    </form>
  );
}
