/**
 * KTI website enquiry -> Odoo CRM (Cloudflare Pages Function).
 *
 * Route: POST /api/enquiry  (JSON body from script.js)
 *
 * The browser never talks to Odoo directly. This function validates the
 * enquiry, decides the team from the selected service and forwards it to
 * Odoo's public website-form endpoint, which creates a crm.lead. An Odoo
 * automation then routes it:
 *   [TPI] -> TPI Enquiries team, alert to tpis@kti.ae (cc info@kti.ae)
 *   [NDT] -> NDT Enquiries team, alert to ndts@kti.ae (cc info@kti.ae)
 *   [GEN] -> General Enquiries team, alert to info@kti.ae
 * and emails the customer an acknowledgement.
 *
 * No API key or password is needed or stored: the Odoo endpoint is the same
 * public form endpoint used by Odoo's own Contact Us page.
 *
 * Environment variables (Cloudflare Pages > Settings > Variables):
 *   ODOO_URL         default https://starlink.kti.ae
 *   ALLOWED_ORIGINS  default https://kti.ae,https://www.kti.ae
 */

const NDT_SERVICES = ['Non-Destructive Testing'];
const TPI_SERVICES = [
  'Third-Party Inspection',
  'Vendor Inspection & Surveillance',
  'QA/QC & Technical Audits',
  'Field Expediting',
];
const TEAM_LABEL = { TPI: 'Third-Party Inspection', NDT: 'NDT', GEN: 'business development' };
const EMAIL_RE = /^[^\s@<>()]+@[^\s@<>()]+\.[^\s@<>()]{2,}$/;

const json = (body, status = 200, extra = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra },
  });

const clean = (value, max) =>
  String(value == null ? '' : value)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .trim()
    .slice(0, max);

function teamFor(service) {
  if (NDT_SERVICES.includes(service)) return 'NDT';
  if (TPI_SERVICES.includes(service)) return 'TPI';
  return 'GEN';
}

function originAllowed(request, env) {
  const origin = request.headers.get('Origin');
  if (!origin) return true; // same-origin navigation or server-side tools
  const allowed = (env.ALLOWED_ORIGINS || 'https://kti.ae,https://www.kti.ae')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
  if (allowed.includes(origin)) return true;
  // Cloudflare preview deployments of this project
  try {
    return new URL(origin).hostname.endsWith('.pages.dev');
  } catch {
    return false;
  }
}

export async function onRequestPost({ request, env }) {
  if (!originAllowed(request, env)) return json({ ok: false, error: 'Origin not allowed' }, 403);

  let data;
  try {
    const type = request.headers.get('Content-Type') || '';
    data = type.includes('application/json')
      ? await request.json()
      : Object.fromEntries((await request.formData()).entries());
  } catch {
    return json({ ok: false, error: 'Invalid request' }, 400);
  }

  // Spam traps: hidden field must stay empty, and humans need a few seconds.
  if (clean(data.website, 200) || (Number(data.elapsed) > 0 && Number(data.elapsed) < 2500)) {
    return json({ ok: true, team: 'KTI', reference: 'received' });
  }

  const enquiry = {
    name: clean(data.name, 120),
    company: clean(data.company, 120),
    email: clean(data.email, 180).toLowerCase(),
    phone: clean(data.phone, 50),
    service: clean(data.service, 80) || 'General Enquiry / Other',
    message: clean(data.message, 4000),
    page: clean(data.page, 300),
  };
  if (!enquiry.name || !enquiry.company || !enquiry.message || !EMAIL_RE.test(enquiry.email)) {
    return json({ ok: false, error: 'Please complete all required fields with a valid email.' }, 422);
  }

  const team = teamFor(enquiry.service);
  const odoo = (env.ODOO_URL || 'https://starlink.kti.ae').replace(/\/+$/, '');
  const country = (request.cf && request.cf.country) || '';

  const form = new FormData();
  form.append('name', `[${team}] ${enquiry.service} - ${enquiry.company}`);
  form.append('contact_name', enquiry.name);
  form.append('partner_name', enquiry.company);
  form.append('email_from', enquiry.email);
  if (enquiry.phone) form.append('phone', enquiry.phone);
  form.append('description', enquiry.message);
  // Extra keys are stored by Odoo under "Other Information" in the lead description.
  form.append('Service requested', enquiry.service);
  form.append('Source', 'www.kti.ae website form' + (country ? ` (visitor country: ${country})` : ''));

  let res;
  try {
    res = await fetch(`${odoo}/website/form/crm.lead`, {
      method: 'POST',
      body: form,
      headers: { 'User-Agent': 'KTI-Website-Enquiry/1.0', Accept: 'application/json' },
    });
  } catch {
    return json({ ok: false, error: 'Enquiry service unreachable' }, 502);
  }

  let out = {};
  try {
    out = await res.json();
  } catch {
    /* Odoo returned HTML (e.g. maintenance page) */
  }
  if (!res.ok || !out.id) {
    return json({ ok: false, error: 'Enquiry could not be registered' }, 502);
  }

  return json({
    ok: true,
    team: TEAM_LABEL[team],
    reference: 'ENQ-' + String(out.id).padStart(5, '0'),
  });
}

export async function onRequestOptions({ request, env }) {
  const origin = request.headers.get('Origin') || '';
  if (!originAllowed(request, env)) return new Response(null, { status: 403 });
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
    },
  });
}

export const onRequest = () => json({ ok: false, error: 'Method not allowed' }, 405, { Allow: 'POST' });
