import { createServer } from 'node:http';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const origin = process.env.SITE_ORIGIN || 'https://catecash.com';
const secret = name => process.env[`${name}_FILE`]
  ? readFileSync(process.env[`${name}_FILE`], 'utf8').trim()
  : process.env[name];
const stripeKey = secret('MERCH_STRIPE_API_KEY') || process.env.STRIPE_API_KEY;
const webhookSecret = secret('STRIPE_WEBHOOK_SECRET');
const printifyKey = secret('PRINTIFY_API_KEY');
const shopId = '29879981';
const productId = '6b04d28d5be9c21c540d5967';
const orderDir = process.env.ORDER_DIR || '/data/orders';
const applicationDir = process.env.APPLICATION_DIR || '/data/applications';
const validatorTiers = Object.freeze({
  standard: { amount: 250000, price: secret('VALIDATOR_STANDARD_PRICE_ID') },
  expedited: { amount: 280000, price: secret('VALIDATOR_EXPEDITED_PRICE_ID') },
});
const shippingCents = 695;
const sizes = Object.freeze({
  S: { variant: 73199, price: 3500 },
  M: { variant: 73203, price: 3500 },
  L: { variant: 73207, price: 3500 },
  XL: { variant: 73211, price: 3500 },
  '2XL': { variant: 73215, price: 3700 },
  '3XL': { variant: 79169, price: 4000 },
  '4XL': { variant: 101476, price: 4300 },
});

function json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(JSON.stringify(body));
}

async function bodyBuffer(req) {
  const chunks = [];
  let length = 0;
  for await (const chunk of req) {
    length += chunk.length;
    if (length > 32_768) throw new Error('Request body too large');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function validSignature(body, header) {
  if (!webhookSecret || !header) return false;
  const parts = Object.fromEntries(header.split(',').map(part => part.split('=', 2)));
  const timestamp = Number(parts.t);
  if (!Number.isInteger(timestamp) || Math.abs(Date.now() / 1000 - timestamp) > 300) return false;
  const digest = createHmac('sha256', webhookSecret).update(`${timestamp}.${body.toString('utf8')}`).digest('hex');
  const actual = Buffer.from(parts.v1 || '', 'hex');
  const expected = Buffer.from(digest, 'hex');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

async function stripeSession(size, quantity) {
  const price = sizes[size].price;
  const form = new URLSearchParams({
    mode: 'payment',
    'payment_method_types[0]': 'card',
    success_url: `${origin}/merch/?status=success`,
    cancel_url: `${origin}/merch/?status=cancelled`,
    'line_items[0][price_data][currency]': 'usd',
    'line_items[0][price_data][unit_amount]': String(price),
    'line_items[0][price_data][product_data][name]': `Catecash limited edition shirt — ${size}`,
    'line_items[0][price_data][product_data][description]': 'White heavyweight cotton shirt',
    'line_items[0][quantity]': String(quantity),
    'shipping_address_collection[allowed_countries][0]': 'US',
    'shipping_options[0][shipping_rate_data][type]': 'fixed_amount',
    'shipping_options[0][shipping_rate_data][fixed_amount][amount]': String(shippingCents),
    'shipping_options[0][shipping_rate_data][fixed_amount][currency]': 'usd',
    'shipping_options[0][shipping_rate_data][display_name]': 'Standard shipping',
    'metadata[size]': size,
    'metadata[quantity]': String(quantity),
    'metadata[printify_variant_id]': String(sizes[size].variant),
    'metadata[store]': 'catecash-merch',
    'metadata[printify_product_id]': productId,
  });
  const response = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${stripeKey}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form,
  });
  const data = await response.json();
  if (!response.ok || !data.url) throw new Error(`Stripe Checkout session failed (${response.status}): ${data.error?.code || data.error?.message || 'unknown error'}`);
  return data.url;
}

function applicationInput(input) {
  const tier = input?.tier;
  const operator = String(input?.operator || '').trim();
  const email = String(input?.email || '').trim();
  const organization = String(input?.organization || '').trim();
  const nodePlan = String(input?.nodePlan || '').trim();
  if (!Object.hasOwn(validatorTiers, tier) || operator.length < 2 || operator.length > 120 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 ||
      organization.length > 120 || nodePlan.length < 20 || nodePlan.length > 500) {
    throw new Error('Complete the application details and select one review option.');
  }
  return { tier, operator, email, organization, nodePlan };
}

async function validatorSession(input) {
  const application = applicationInput(input);
  const price = validatorTiers[application.tier].price;
  if (!price) throw new Error('Operator checkout is being prepared.');
  const form = new URLSearchParams({
    mode: 'payment',
    'payment_method_types[0]': 'card',
    success_url: `${origin}/validator/?status=success`,
    cancel_url: `${origin}/validator/?status=cancelled`,
    customer_email: application.email,
    'line_items[0][price]': price,
    'line_items[0][quantity]': '1',
    'metadata[store]': 'catecash-validator-application',
    'metadata[tier]': application.tier,
    'metadata[operator]': application.operator,
    'metadata[email]': application.email,
    'metadata[organization]': application.organization,
    'metadata[node_plan]': application.nodePlan,
  });
  const response = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${stripeKey}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form,
  });
  const data = await response.json();
  if (!response.ok || !data.url) throw new Error(`Stripe Checkout session failed (${response.status}): ${data.error?.code || data.error?.message || 'unknown error'}`);
  return data.url;
}

async function recordApplication(session) {
  const metadata = session.metadata || {};
  const tier = validatorTiers[metadata.tier];
  if (metadata.store !== 'catecash-validator-application' || !tier ||
      session.payment_status !== 'paid' || session.currency !== 'usd' ||
      session.amount_total !== tier.amount) throw new Error('Invalid paid validator application');
  const application = applicationInput({ tier: metadata.tier, operator: metadata.operator,
    email: metadata.email, organization: metadata.organization, nodePlan: metadata.node_plan });
  if (session.customer_details?.email?.toLowerCase() !== application.email.toLowerCase()) {
    throw new Error('Validator application email does not match payment');
  }
  await mkdir(applicationDir, { recursive: true });
  const record = { stripe_session_id: session.id, paid_at: new Date().toISOString(),
    amount_cents: tier.amount, currency: 'usd', status: 'pending_review', ...application };
  try {
    await writeFile(join(applicationDir, `${session.id}.json`), JSON.stringify(record), { flag: 'wx', mode: 0o600 });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
}

function orderFromSession(session) {
  const size = session.metadata?.size;
  const quantity = Number(session.metadata?.quantity);
  const details = session.collected_information?.shipping_details || session.shipping_details;
  const address = details?.address;
  const name = details?.name?.trim().split(/\s+/) || [];
  const email = session.customer_details?.email || session.customer_email;
  if (!sizes[size] || session.metadata?.store !== 'catecash-merch' ||
      session.metadata?.printify_product_id !== productId ||
      sizes[size].variant !== Number(session.metadata?.printify_variant_id) ||
      !Number.isInteger(quantity) || quantity < 1 || quantity > 5 ||
      session.payment_status !== 'paid' || session.currency !== 'usd' ||
      session.amount_total !== sizes[size].price * quantity + shippingCents ||
      address?.country !== 'US' || !address.line1 || !address.city || !address.state ||
      !address.postal_code || !name.length || !email) {
    throw new Error('Paid session is missing valid merchandise or shipping details');
  }
  return {
    external_id: session.id,
    label: `Catecash ${session.id}`,
    line_items: [{ product_id: productId, variant_id: sizes[size].variant, quantity }],
    shipping_method: 1,
    send_shipping_notification: false,
    address_to: {
      first_name: name[0], last_name: name.slice(1).join(' ') || name[0], email,
      country: 'US', region: address.state, address1: address.line1,
      address2: address.line2 || '', city: address.city, zip: address.postal_code,
      ...(details.phone ? { phone: details.phone } : {}),
    },
  };
}

async function fulfill(session) {
  const order = orderFromSession(session);
  const recordPath = join(orderDir, `${session.id}.json`);
  await mkdir(orderDir, { recursive: true });
  try {
    const existing = JSON.parse(await readFile(recordPath, 'utf8'));
    if (existing.printify_order_id || existing.already_exists) return;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  const response = await fetch(`https://api.printify.com/v1/shops/${shopId}/orders.json`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${printifyKey}`, 'Content-Type': 'application/json', 'User-Agent': 'CatecashMerch/1.0' },
    body: JSON.stringify(order),
  });
  const result = await response.json();
  if (response.status === 409) {
    try {
      await writeFile(recordPath, JSON.stringify({ stripe_session_id: session.id, already_exists: true, checked_at: new Date().toISOString() }), { flag: 'wx', mode: 0o600 });
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
    }
    console.info('Printify order already exists for Stripe session', session.id);
    return;
  }
  if (!response.ok || !result.id) throw new Error(`Printify order failed (${response.status}): ${result.error || result.message || 'unknown error'}`);
  try {
    await writeFile(recordPath, JSON.stringify({ stripe_session_id: session.id, printify_order_id: result.id, created_at: new Date().toISOString() }), { flag: 'wx', mode: 0o600 });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
  console.info('Created Printify order', result.id, 'for Stripe session', session.id);
}

const server = createServer(async (req, res) => {
  try {
    if (req.method === 'GET' && req.url === '/api/merch/health') return json(res, 200, { checkout_ready: Boolean(stripeKey && webhookSecret && printifyKey) });
    if (req.method === 'POST' && req.url === '/api/merch/checkout') {
      if (!stripeKey || !webhookSecret || !printifyKey) return json(res, 503, { error: 'Checkout is being prepared.' });
      const input = JSON.parse((await bodyBuffer(req)).toString('utf8'));
      const quantity = Number(input.quantity);
      if (!Object.hasOwn(sizes, input.size) || !Number.isInteger(quantity) || quantity < 1 || quantity > 5) return json(res, 400, { error: 'Choose an available size and quantity.' });
      return json(res, 200, { url: await stripeSession(input.size, quantity) });
    }
    if (req.method === 'POST' && req.url === '/api/validator/checkout') {
      if (!stripeKey || !webhookSecret || !validatorTiers.standard.price || !validatorTiers.expedited.price) return json(res, 503, { error: 'Operator checkout is being prepared.' });
      const input = JSON.parse((await bodyBuffer(req)).toString('utf8'));
      try { return json(res, 200, { url: await validatorSession(input) }); }
      catch (error) {
        if (error.message.startsWith('Complete the application')) return json(res, 400, { error: error.message });
        throw error;
      }
    }
    if (req.method === 'POST' && req.url === '/api/merch/webhook') {
      const body = await bodyBuffer(req);
      if (!validSignature(body, req.headers['stripe-signature'])) return json(res, 400, { error: 'Invalid signature' });
      const event = JSON.parse(body.toString('utf8'));
      if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
        if (event.data?.object?.payment_status === 'paid') {
          if (event.data.object.metadata?.store === 'catecash-merch') await fulfill(event.data.object);
          else if (event.data.object.metadata?.store === 'catecash-validator-application') await recordApplication(event.data.object);
        }
      }
      return json(res, 200, { received: true });
    }
    return json(res, 404, { error: 'Not found' });
  } catch (error) {
    console.error(error);
    return json(res, error.message === 'Request body too large' ? 413 : 500, { error: 'The request could not be completed. Please try again.' });
  }
});

if (process.env.NODE_ENV !== 'test') server.listen(Number(process.env.PORT || 3000), '0.0.0.0');
export { server, sizes, validatorTiers, applicationInput, validatorSession, validSignature, orderFromSession, fulfill, stripeSession, recordApplication };
