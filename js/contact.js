// Contact form: inline validation, delivery through the Akaman server
// (or straight to FormSubmit when the site is hosted without it),
// and an option to send the same details on WhatsApp.
document.addEventListener('DOMContentLoaded', () => {
    // Most computers can't dial, so there the call button copies the number instead
    const callNote = document.getElementById('callNote');
    document.getElementById('callButton').addEventListener('click', async event => {
        if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
        event.preventDefault();
        try {
            await navigator.clipboard.writeText('+254110981470');
            callNote.textContent = 'Number copied';
        } catch {
            callNote.textContent = 'Dial from your phone';
        }
        setTimeout(() => { callNote.textContent = 'Call'; }, 4000);
    });

    const form = document.getElementById('contactForm');
    const status = document.getElementById('formStatus');
    const submitButton = document.getElementById('submitButton');
    const whatsappButton = document.getElementById('whatsappButton');

    if (!form || !status || !submitButton || !whatsappButton) return;

    // FormSubmit's code for the Akaman Works inbox
    const formCode = '7a21a070730a5b087ae12b55bb985eeb';
    const whatsappNumber = '254110981470';

    // A house designed on the home page arrives as ?idea=...
    const idea = new URLSearchParams(window.location.search).get('idea');
    if (idea) {
        form.elements.message.value = idea.slice(0, 500);
        form.querySelector('[value="3D Architectural Rendering"]').checked = true;
    }

    const value = name =>
        String(new FormData(form).get(name) || '').trim();

    const checks = {
        projectType: () =>
            value('projectType') ? '' : 'Choose what you need. "Not sure yet" is fine.',
        name: () =>
            value('name') ? '' : 'Enter your name.',
        email: () =>
            /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value('email'))
                ? ''
                : 'Enter a valid email address, like name@example.com.'
    };

    const setError = (name, text) => {
        const field = form.querySelector(`[data-field="${name}"]`);
        field.classList.toggle('has-error', Boolean(text));
        field.querySelector('.field-error').textContent = text;
        field.querySelectorAll('input, textarea').forEach(control => {
            control.setAttribute('aria-invalid', String(Boolean(text)));
        });
    };

    // Shows errors for the given fields and focuses the first problem.
    const validate = names => {
        const failed = names.filter(name => {
            const text = checks[name]();
            setError(name, text);
            return text;
        });

        if (failed.length) {
            form.querySelector(
                `[data-field="${failed[0]}"] input, ` +
                `[data-field="${failed[0]}"] textarea`
            ).focus();
        }

        return failed.length === 0;
    };

    // Clear an error as soon as the visitor fixes it.
    form.addEventListener('input', event => {
        const field = event.target.closest('.field.has-error');
        if (field) {
            const name = field.dataset.field;
            setError(name, checks[name]());
        }
    });

    // Posts to a URL and gives up after 20 seconds instead of hanging.
    const post = (url, headers, body) => fetch(url, {
        method: 'POST',
        headers: { Accept: 'application/json', ...headers },
        body,
        signal: AbortSignal.timeout(20000)
    });

    const sendInquiry = async () => {
        const details = Object.fromEntries(
            ['name', 'email', 'phone', 'projectType', 'site', 'message']
                .map(name => [name, value(name)])
        );

        // The server saves the inquiry at once and emails it in the background.
        let response = await post(
            '/api/contact',
            { 'Content-Type': 'application/json' },
            JSON.stringify(details)
        ).catch(() => null);

        // No Akaman server here (static hosting): email directly.
        if (!response || [404, 405, 501].includes(response.status)) {
            response = await post(
                `https://formsubmit.co/ajax/${formCode}`,
                {},
                new FormData(form)
            );
        }

        const result = await response.json();

        if (!response.ok || String(result.success) === 'false') {
            throw new Error(result.message || 'The inquiry was rejected.');
        }
    };

    const showStatus = (text, type) => {
        status.textContent = text;
        status.className = type;
    };

    whatsappButton.addEventListener('click', () => {
        // WhatsApp already identifies the sender, so email is not needed.
        Object.keys(checks).forEach(name => setError(name, ''));
        if (!validate(['projectType', 'name'])) return;

        // WhatsApp shows *text* in bold. Details left blank are skipped.
        const service = value('projectType');
        const details = [
            ['Name', value('name')],
            ['Service', service === 'Other' ? 'Not sure yet, I would like some advice' : service],
            ['Site location or plot size', value('site')],
            ['Phone', value('phone')],
            ['Email', value('email')],
            ['Project details', value('message')]
        ].filter(([, detail]) => detail).map(([label, detail]) => `*${label}:* ${detail}`);

        const text = [
            'Hello Akaman Works,',
            'I would like to inquire about working with you on a project. Here are my details:',
            details.join('\n'),
            'Please let me know the next steps and a convenient time to discuss this further.',
            `Kind regards,\n${value('name')}`
        ].join('\n\n');

        window.open(
            `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(text)}`,
            '_blank',
            'noopener'
        );
    });

    form.addEventListener('submit', async event => {
        event.preventDefault();

        if (submitButton.disabled) return;
        showStatus('', '');
        if (!validate(Object.keys(checks))) return;

        // Only bots fill in the hidden field.
        if (value('_honey')) {
            showStatus('Your inquiry could not be sent. Please try again.', 'error');
            return;
        }

        submitButton.disabled = true;
        submitButton.textContent = 'Sending…';

        try {
            await sendInquiry();

            form.reset();
            showStatus("Thank you. Your inquiry has been sent and we'll be in touch.", 'success');
        } catch (error) {
            console.error('Akaman Works form submission error:', error);
            showStatus(
                "We couldn't send your inquiry. Please try again, or use " +
                'the WhatsApp button and we\'ll get the same details.',
                'error'
            );
        } finally {
            submitButton.disabled = false;
            submitButton.textContent = 'Send inquiry';
        }
    });
});
