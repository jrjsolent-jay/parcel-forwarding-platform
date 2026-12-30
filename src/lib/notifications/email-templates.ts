import type { BrandConfig } from "@/config/brand";
import { DEFAULT_BRAND_CONFIG } from "@/config/brand";

export interface EmailTemplateResult {
  subject: string;
  templateName: string;
  html: string;
}

function wrapLayout(
  title: string,
  bodyHtml: string,
  brand: BrandConfig = DEFAULT_BRAND_CONFIG,
): string {
  return `<!DOCTYPE html>
<html>
<body style="margin:0;padding:24px;background:#f7f6f2;font-family:Arial,sans-serif;color:#0f223d;">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e4e1d9;border-radius:12px;overflow:hidden;">
    <div style="background:${brand.primaryColorHex};padding:18px 24px;color:#ffffff;">
      <strong style="font-size:16px;">${brand.brandName}</strong>
      <span style="font-size:12px;color:#cbd5e1;margin-left:8px;">${brand.tagline}</span>
    </div>
    <div style="padding:24px;">
      <h2 style="margin:0 0 12px;font-size:18px;color:${brand.primaryColorHex};">${title}</h2>
      ${bodyHtml}
    </div>
    <div style="background:#f7f6f2;padding:14px 24px;font-size:11px;color:#5b6472;border-top:1px solid #e4e1d9;">
      ${brand.legalEntityName} · ${brand.footerAttribution} · Support: ${brand.supportEmail}
    </div>
  </div>
</body>
</html>`;
}

export function buildParcelArrivedEmail(
  params: {
    customerName: string;
    suiteId: string;
    trackingNumber: string;
    merchantName: string;
    weightLbs: number;
    rackBinCode: string;
    isHold: boolean;
  },
  brand: BrandConfig = DEFAULT_BRAND_CONFIG,
): EmailTemplateResult {
  const subject = `[${brand.brandName}] Parcel Arrived at ${brand.warehouse.state} Hub — ${params.trackingNumber}`;
  const html = wrapLayout(
    params.isHold
      ? "Parcel Logged on Compliance Hold"
      : "Your Parcel Has Arrived!",
    `<p>Hi ${params.customerName},</p>
     <p>We received your package from <strong>${params.merchantName}</strong> for suite <code>${params.suiteId}</code>.</p>
     <ul>
       <li><strong>Tracking:</strong> ${params.trackingNumber}</li>
       <li><strong>Chargeable Weight:</strong> ${params.weightLbs.toFixed(2)} lbs</li>
       <li><strong>Rack Bin:</strong> ${params.rackBinCode}</li>
       <li><strong>Status:</strong> ${params.isHold ? "HOLD (Review Required — Sea Cargo candidate)" : "STORED (30 days free storage started)"}</li>
     </ul>
     <p>Log in to inspect intake photos or add it to a consolidation request.</p>`,
    brand,
  );
  return { subject, templateName: "parcel_arrived", html };
}

export function buildStorageExpiryEmail(
  params: { customerName: string; trackingNumber: string; daysLeft: number },
  brand: BrandConfig = DEFAULT_BRAND_CONFIG,
): EmailTemplateResult {
  return {
    subject: `[${brand.brandName}] Storage Reminder: ${params.daysLeft} days left for ${params.trackingNumber}`,
    templateName: "storage_expiry_warning",
    html: wrapLayout(
      "Free Storage Expiring Soon",
      `<p>Hi ${params.customerName},</p>
       <p>Parcel <code>${params.trackingNumber}</code> has <strong>${params.daysLeft} day(s)</strong> remaining in your ${brand.freeStorageDays}-day free storage window.</p>
       <p>Consolidate soon to avoid the $${(brand.overdueStorageFeePerDayCents / 100).toFixed(2)}/day overdue storage fee.</p>`,
      brand,
    ),
  };
}

export function buildConsolidationReadyEmail(
  params: {
    customerName: string;
    referenceCode: string;
    finalWeightLbs: number;
    savedWeightLbs: number;
    totalFormatted: string;
  },
  brand: BrandConfig = DEFAULT_BRAND_CONFIG,
): EmailTemplateResult {
  return {
    subject: `[${brand.brandName}] ${params.referenceCode} Packed & Ready to Pay`,
    templateName: "consolidation_ready",
    html: wrapLayout(
      "Your Master Carton Is Packed!",
      `<p>Hi ${params.customerName},</p>
       <p>Consolidation <strong>${params.referenceCode}</strong> has been repacked and weighed at our ${brand.warehouse.city} hub.</p>
       <ul>
         <li><strong>Final Chargeable Weight:</strong> ${params.finalWeightLbs.toFixed(2)} lbs</li>
         <li><strong>Repack Savings:</strong> ${params.savedWeightLbs.toFixed(2)} lbs saved</li>
         <li><strong>Amount Due:</strong> ${params.totalFormatted}</li>
       </ul>`,
      brand,
    ),
  };
}

export function buildPaymentConfirmedEmail(
  params: {
    customerName: string;
    referenceCode: string;
    awb: string;
    receiptNumber: string;
    amountFormatted: string;
    methodLabel: string;
  },
  brand: BrandConfig = DEFAULT_BRAND_CONFIG,
): EmailTemplateResult {
  return {
    subject: `[${brand.brandName}] Payment Confirmed — Receipt ${params.receiptNumber}`,
    templateName: "payment_confirmed",
    html: wrapLayout(
      "Payment Received & Shipment Queued",
      `<p>Hi ${params.customerName},</p>
       <p>Thank you! Your payment of <strong>${params.amountFormatted}</strong> (${params.methodLabel}) for <strong>${params.referenceCode}</strong> is confirmed.</p>
       <ul>
         <li><strong>Official Receipt:</strong> ${params.receiptNumber}</li>
         <li><strong>Tracking / AWB:</strong> ${params.awb}</li>
       </ul>`,
      brand,
    ),
  };
}

export function buildMilestoneEmail(
  params: {
    customerName: string;
    awb: string;
    milestone: string;
    location: string;
    note: string;
  },
  brand: BrandConfig = DEFAULT_BRAND_CONFIG,
): EmailTemplateResult {
  return {
    subject: `[${brand.brandName}] Shipment Update: ${params.milestone} (${params.awb})`,
    templateName: "shipment_milestone",
    html: wrapLayout(
      params.milestone,
      `<p>Hi ${params.customerName},</p>
       <p>Your shipment <strong>${params.awb}</strong> has a new tracking update:</p>
       <p><strong>${params.milestone}</strong> — ${params.location}</p>
       <p>${params.note}</p>`,
      brand,
    ),
  };
}

export async function dispatchTransactionalEmail(input: {
  toEmail: string;
  template: EmailTemplateResult;
}): Promise<{ provider: "RESEND" | "CONSOLE_DEMO"; status: "SENT" | "LOGGED_DEMO" | "FAILED" }> {
  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.RESEND_FROM_EMAIL ?? `${DEFAULT_BRAND_CONFIG.brandName} <no-reply@${DEFAULT_BRAND_CONFIG.domain}>`;

  if (apiKey) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [input.toEmail],
          subject: input.template.subject,
          html: input.template.html,
        }),
      });
      if (res.ok) {
        return { provider: "RESEND", status: "SENT" };
      }
    } catch {
      return { provider: "RESEND", status: "FAILED" };
    }
    return { provider: "RESEND", status: "FAILED" };
  }

  return { provider: "CONSOLE_DEMO", status: "LOGGED_DEMO" };
}
