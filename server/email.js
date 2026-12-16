const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

// Escape user-provided text before inserting it into HTML email markup
function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);
}

function formatItemLabel(item) {
  return item.size ? `${item.name} (${item.size})` : item.name;
}

export async function sendPickupReceiptEmail(order, user) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return false;

  const itemRows = order.items
    .map((item) => `<li>${escapeHtml(formatItemLabel(item))} × ${item.quantity} — €${(item.price * item.quantity).toFixed(2)}</li>`)
    .join('');

  const noteLine = order.note ? `<p style="color:#6b6b6b;margin:0 0 16px;"><strong>Note:</strong> ${escapeHtml(order.note)}</p>` : '';

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        from: 'kofi <onboarding@resend.dev>',
        to: [user.email],
        subject: `kofi — Pickup Order Confirmed (${order.orderNumber})`,
        html: `
          <div style="font-family:Inter,Helvetica,Arial,sans-serif;color:#191919;max-width:520px;margin:0 auto;padding:24px;">
            <h2 style="margin:0 0 8px;">Order confirmed (${escapeHtml(order.orderNumber)})</h2>
            <p style="color:#6b6b6b;margin:0 0 16px;">Hi ${escapeHtml(user.name)}, we are preparing your pickup order.</p>
            <p style="background:#f7f7f5;padding:12px 14px;border-radius:8px;margin:0 0 16px;">
              <strong>Pickup:</strong> ${escapeHtml(order.pickupLocation)}<br/>
              <strong>Ready:</strong> ${escapeHtml(order.pickupTime)}
            </p>
            <ul style="padding-left:18px;margin:0 0 16px;">${itemRows}</ul>
            ${noteLine}
            <p><strong>Total paid: €${order.totalAmount.toFixed(2)}</strong></p>
          </div>
        `,
      }),
    });

    if (!response.ok) {
      console.error('Resend email failed:', response.status, await response.text());
      return false;
    }
    return true;
  } catch (err) {
    // Log email errors without throwing so an email outage never breaks a paid order
    console.error('Resend email error:', err.message);
    return false;
  }
}
