const form = document.querySelector('#application-form');
const status = document.querySelector('#form-status');
const button = document.querySelector('#checkout-button');
const total = document.querySelector('#total');
const prices = { standard: '$2,500.00', expedited: '$2,800.00' };
form.addEventListener('change', () => { total.textContent = prices[form.elements.tier.value]; });
const result = new URLSearchParams(location.search).get('status');
if (result === 'success') status.textContent = 'Thank you. If your payment completed, Stripe will confirm it and your application will enter review.';
if (result === 'cancelled') status.textContent = 'Checkout was cancelled. Your application has not been submitted.';
form.addEventListener('submit', async event => {
  event.preventDefault();
  button.disabled = true;
  status.textContent = 'Opening secure checkout…';
  const input = Object.fromEntries(new FormData(form));
  try {
    const response = await fetch('/api/validator/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) });
    const data = await response.json();
    if (!response.ok || !data.url) throw new Error(data.error || 'Checkout is temporarily unavailable.');
    location.assign(data.url);
  } catch (error) {
    status.textContent = error.message;
    button.disabled = false;
  }
});
