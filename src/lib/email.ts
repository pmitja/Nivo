import { Resend } from "resend";

import {
  contactInquiryConfirmationEmail,
  contractorLeadNotificationEmail,
  leadConfirmationEmail,
  reviewRequestEmail,
  type ContactInquiry,
  type ContractorLeadNotification,
  type LeadConfirmation,
  type ReviewRequest,
} from "@/lib/email-templates";

const DEFAULT_FROM = "Obrtio <info@obrtio.si>";

/**
 * RESEND_DEV_RECIPIENT preusmeri vso pošto na testni naslov. V produkciji tega
 * nikoli ne upoštevamo, sicer stranka svojega potrdila ne dobi. Vercel tudi na
 * preview deploymentih nastavi NODE_ENV=production, zato ločimo po VERCEL_ENV.
 */
function isProduction() {
  return process.env.VERCEL_ENV ? process.env.VERCEL_ENV === "production" : process.env.NODE_ENV === "production";
}

function recipient(intended: string) {
  if (isProduction()) return intended;
  return process.env.RESEND_DEV_RECIPIENT || intended;
}

type LeadConfirmationEmail = LeadConfirmation & { customerEmail: string };

export async function sendLeadConfirmationEmail({ customerEmail, ...lead }: LeadConfirmationEmail) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error("RESEND_API_KEY ni nastavljen.");
  }

  const template = leadConfirmationEmail(lead);
  const { error } = await new Resend(apiKey).emails.send({
    from: process.env.EMAIL_FROM || DEFAULT_FROM,
    to: recipient(customerEmail),
    // Odgovor stranke gre obrtniku, ne Obrtiu.
    replyTo: lead.companyEmail,
    subject: template.subject,
    text: template.text,
    html: template.html,
  });

  if (error) {
    throw new Error(error.message);
  }
}

export async function sendContactInquiryConfirmationEmail(inquiry: ContactInquiry, locale: "sl" | "en" = "sl") {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error("RESEND_API_KEY ni nastavljen.");
  }

  const resend = new Resend(apiKey);
  const from = process.env.EMAIL_FROM || DEFAULT_FROM;

  const confirmation = contactInquiryConfirmationEmail(inquiry, locale);
  const { error: confirmationError } = await resend.emails.send({
    from,
    to: recipient(inquiry.email),
    subject: confirmation.subject,
    html: confirmation.html,
    text: confirmation.text,
  });

  if (confirmationError) {
    throw new Error(confirmationError.message);
  }
}

type EmailTemplate = { subject: string; html: string; text: string };

async function sendTemplate(to: string, template: EmailTemplate, replyTo?: string | null) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error("RESEND_API_KEY ni nastavljen.");
  }

  const { error } = await new Resend(apiKey).emails.send({
    from: process.env.EMAIL_FROM || DEFAULT_FROM,
    to: recipient(to),
    replyTo: replyTo || undefined,
    subject: template.subject,
    text: template.text,
    html: template.html,
  });

  if (error) {
    throw new Error(error.message);
  }
}

/** Obvestilo obrtniku o novem povprasevanju. Odgovor gre neposredno stranki. */
export async function sendContractorLeadEmail({ companyEmail, ...lead }: ContractorLeadNotification & { companyEmail: string }) {
  await sendTemplate(companyEmail, contractorLeadNotificationEmail(lead), lead.customerEmail);
}

/** Prosnja za oceno stranki. Odgovor gre obrtniku, ne Obrtiu. */
export async function sendReviewRequestEmail({
  customerEmail,
  companyEmail,
  ...request
}: ReviewRequest & { customerEmail: string; companyEmail?: string | null }) {
  await sendTemplate(customerEmail, reviewRequestEmail(request), companyEmail);
}
