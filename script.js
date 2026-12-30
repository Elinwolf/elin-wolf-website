const toggle = document.querySelector('.menu-toggle');
const nav = document.querySelector('.nav');

toggle.addEventListener('click', () => {
  const open = nav.classList.toggle('open');
  toggle.setAttribute('aria-expanded', String(open));
});

document.querySelectorAll('.nav a').forEach(link => link.addEventListener('click', () => {
  nav.classList.remove('open');
  toggle.setAttribute('aria-expanded', 'false');
}));

// Content stays visible unless the reveal controller is ready.
let revealObserver;
const disableReveals = () => {
  document.documentElement.classList.remove('reveal-ready');
  if (revealObserver) revealObserver.disconnect();
};

try {
  revealObserver = new IntersectionObserver(entries => {
    try {
      entries.forEach(entry => {
        if (entry.isIntersecting) entry.target.classList.add('visible');
      });
    } catch (error) {
      disableReveals();
    }
  }, { threshold: 0.12 });

  document.querySelectorAll('.reveal').forEach(el => revealObserver.observe(el));
  document.documentElement.classList.add('reveal-ready');
} catch (error) {
  disableReveals();
}
document.getElementById('year').textContent = new Date().getFullYear();

const inquiryForm = document.getElementById('inquiry-form');

// Explicit booking intent selects a category; generic links ask the visitor to choose.
// No inference from advertising parameters, and the visitor can always change it.
if (inquiryForm) {
  const eventTypeSelect = inquiryForm.elements.namedItem('type');
  document.querySelectorAll('a[href="#contact"]').forEach(link => {
    link.addEventListener('click', () => {
      eventTypeSelect.value = link.dataset.eventType || inquiryForm.dataset.defaultEventType || '';
    });
  });
}

if (inquiryForm) inquiryForm.addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button[type="submit"]');
  if (button.disabled || !form.reportValidity()) return;
  const status = document.getElementById('form-status');
  const originalButtonText = button.textContent;
  const consentToken = window.elinConsent?.snapshot() ?? null;

  button.disabled = true;
  button.textContent = 'Sending…';
  status.className = 'form-note';
  status.textContent = 'Sending your inquiry…';

  try {
    const formData = new FormData(form);
    // Only predefined categories may be sent to Analytics, never free-text fields.
    const eventTypes = new Map([
      ['Wedding', 'wedding'],
      ['Corporate Event', 'corporate'],
      ['Private Event', 'private_event'],
      ['Proposal', 'proposal'],
      ['Other', 'other']
    ]);
    const eventType = eventTypes.get(formData.get('type')) || 'other';
    const response = await fetch(form.action, {
      method: 'POST',
      body: formData,
      headers: { Accept: 'application/json' }
    });

    if (!response.ok) throw new Error('Unable to submit inquiry');
    const result = await response.json();
    if (result?.success !== true && result?.success !== 'true') {
      throw new Error('FormSubmit did not confirm success');
    }

    form.reset();
    status.className = 'form-note form-success';
    status.textContent = 'Thank you! Your inquiry has been sent. Elin will be in touch soon.';
    button.textContent = 'Inquiry Sent';
    // Analytics must never interrupt a successful inquiry or trigger a retry.
    try {
      if (window.elinConsent?.allows(consentToken) && typeof window.gtag === 'function') {
        window.gtag('event', 'generate_lead', { event_type: eventType });
      }
    } catch (analyticsError) {
      // Keep the successful form state if Analytics is unavailable.
    }
  } catch (error) {
    status.className = 'form-note form-error';
    status.textContent = 'We could not confirm delivery. Your inquiry may already have reached Elin. Please email music.by.elink@gmail.com to confirm before submitting again. Your details have been kept below.';
    button.disabled = false;
    button.textContent = originalButtonText;
  }
});
