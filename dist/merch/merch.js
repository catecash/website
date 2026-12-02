const prices = { S: 3500, M: 3500, L: 3500, XL: 3500, '2XL': 3700, '3XL': 4000, '4XL': 4300 };
const form = document.querySelector('#order-form');
const price = document.querySelector('#price');
const status = document.querySelector('#form-status');
const button = document.querySelector('#checkout-button');
const quantity = document.querySelector('#quantity');
const selectedSize = () => form.querySelector('input[name="size"]:checked').value;
function updatePrice() { price.textContent = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(prices[selectedSize()] * Number(quantity.value) / 100); }
form.addEventListener('change', updatePrice);
document.querySelectorAll('.thumbnails button').forEach(thumb => thumb.addEventListener('click', () => {
  const view = thumb.dataset.image;
  const image = document.querySelector('#shirt-image');
  image.src = `/assets/catecash-shirt-${view}.jpg`;
  image.alt = `${view === 'front' ? 'Front' : 'Back'} view of the white cate cash limited edition shirt`;
  document.querySelectorAll('.thumbnails button').forEach(item => item.setAttribute('aria-pressed', String(item === thumb)));
}));
const result = new URLSearchParams(location.search).get('status');
if (result === 'success') status.textContent = 'Thanks for supporting cate cash! If your payment completed, Stripe will confirm it and we’ll start preparing your order.';
if (result === 'cancelled') status.textContent = 'Checkout was cancelled. You can try again whenever you’re ready.';
form.addEventListener('submit', async event => {
  event.preventDefault();
  button.disabled = true;
  status.textContent = 'Opening secure checkout…';
  try {
    const response = await fetch('/api/merch/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ size: selectedSize(), quantity: Number(quantity.value) }) });
    const data = await response.json();
    if (!response.ok || !data.url) throw new Error(data.error || 'Checkout is temporarily unavailable.');
    location.assign(data.url);
  } catch (error) {
    status.textContent = error.message;
    button.disabled = false;
  }
});
