"use client";

import { useActionState, useState } from "react";
import { Check, Copy, KeyRound, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { resetClientPasswordAction, type ResetClientPasswordState } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initialState: ResetClientPasswordState = { ok: false, message: "" };

export function ResetClientPasswordDialog({
  companyId,
  companyName,
  loginEmail,
  companyEmail,
}: {
  companyId: string;
  companyName: string;
  loginEmail: string | null;
  companyEmail: string;
}) {
  const [open, setOpen] = useState(false);
  const [formKey, setFormKey] = useState(0);

  function handleOpenChange(next: boolean) {
    setOpen(next);
    // Ob zaprtju pobrišemo stanje, da geslo ne ostane vidno.
    if (!next) setFormKey((key) => key + 1);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="secondary" size="sm">
          <KeyRound className="h-4 w-4" aria-hidden="true" />
          Ponastavi geslo
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-[520px]">
        <DialogHeader>
          <DialogTitle>Ponastavi geslo</DialogTitle>
          <DialogDescription className="mt-1 text-sm font-semibold text-[#777382]">
            {companyName}
          </DialogDescription>
        </DialogHeader>
        <ResetForm
          key={formKey}
          companyId={companyId}
          loginEmail={loginEmail}
          companyEmail={companyEmail}
          onDone={() => handleOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

function ResetForm({
  companyId,
  loginEmail,
  companyEmail,
  onDone,
}: {
  companyId: string;
  loginEmail: string | null;
  companyEmail: string;
  onDone: () => void;
}) {
  const emailsDiffer = Boolean(loginEmail) && loginEmail !== companyEmail.toLowerCase().trim();
  const [state, action, pending] = useActionState(resetClientPasswordAction, initialState);
  const [copied, setCopied] = useState(false);

  async function copyPassword() {
    if (!state.password) return;
    try {
      await navigator.clipboard.writeText(state.password);
      setCopied(true);
      toast.success("Geslo je kopirano.");
    } catch {
      toast.error("Kopiranje ni uspelo. Geslo označite ročno.");
    }
  }

  if (state.ok && state.password) {
    return (
      <div className="grid gap-4 px-6 py-5">
        <p className="text-sm font-semibold text-[#686473]">
          Novo geslo za <span className="font-extrabold text-[#16151D]">{state.email}</span>. Prikazano je samo zdaj, zato ga
          kopirajte in pošljite stranki. Stranka je bila odjavljena z vseh naprav.
        </p>
        <div className="flex items-center gap-2 rounded-[12px] border border-[#EEEAF5] bg-[#FBFAFF] p-3">
          <code className="flex-1 select-all break-all font-mono text-base font-bold">{state.password}</code>
          <Button type="button" variant="secondary" size="sm" onClick={copyPassword}>
            {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
            {copied ? "Kopirano" : "Kopiraj"}
          </Button>
        </div>
        <p className="text-sm text-[#8A8694]">Stranka lahko geslo po prijavi zamenja v Nastavitvah.</p>
        <Button type="button" onClick={onDone} className="justify-self-start">
          Zapri
        </Button>
      </div>
    );
  }

  return (
    <form action={action} className="grid gap-4 px-6 py-5">
      <input type="hidden" name="companyId" value={companyId} />
      <p className="text-sm font-semibold text-[#686473]">
        Staro geslo bo prenehalo delovati, stranka pa bo odjavljena z vseh naprav. Če polje pustite prazno, sistem ustvari
        varno začasno geslo.
      </p>
      {!loginEmail ? (
        <p className="rounded-[12px] bg-[#FFF5F5] px-4 py-3 text-sm font-bold text-[#9B2C2C]">
          Ta stranka nima uporabniškega računa za prijavo.
        </p>
      ) : null}
      {emailsDiffer ? (
        <p className="rounded-[12px] bg-[#FFF8EB] px-4 py-3 text-sm font-semibold text-[#8A5A00]">
          E-pošta za prijavo (<strong>{loginEmail}</strong>) se razlikuje od e-pošte podjetja (<strong>{companyEmail}</strong>).
          Stranka se prijavi z e-pošto za prijavo. Če želite, jo spodaj spremenite.
        </p>
      ) : null}
      <div className="grid gap-2">
        <Label htmlFor={`reset-email-${companyId}`}>E-pošta za prijavo</Label>
        <Input
          id={`reset-email-${companyId}`}
          name="loginEmail"
          type="email"
          autoComplete="off"
          required
          defaultValue={loginEmail ?? ""}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor={`reset-password-${companyId}`}>Novo geslo (neobvezno)</Label>
        <Input
          id={`reset-password-${companyId}`}
          name="newPassword"
          type="text"
          autoComplete="off"
          minLength={10}
          placeholder="Pustite prazno za samodejno geslo"
        />
      </div>

      {state.message && !state.ok ? (
        <p className="rounded-[12px] bg-[#FFF5F5] px-4 py-3 text-sm font-bold text-[#9B2C2C]">{state.message}</p>
      ) : null}

      <Button type="submit" disabled={pending} className="justify-self-start">
        {pending ? (
          <LoaderCircle className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
        ) : (
          <KeyRound className="h-4 w-4" aria-hidden="true" />
        )}
        {pending ? "Ponastavljam ..." : "Ponastavi geslo"}
      </Button>
    </form>
  );
}
